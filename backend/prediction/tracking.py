"""Forward evaluation of NSE and BSE forecasts. All stored timestamps are ISO 8601 IST."""
import logging
import math
import os
import random
import sqlite3
from contextlib import closing
from datetime import datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import holidays
import yfinance as yf
import pandas as pd
import requests
from urllib.parse import quote
from data_ingestion.upstox_fetcher import UPSTOX_ISIN_MAP
from prediction.universe import stocks
from dotenv import load_dotenv

load_dotenv()

IST = ZoneInfo("Asia/Kolkata")
HOLIDAYS = holidays.financial_holidays("XNSE")
HOLIDAYS.update([datetime.fromisoformat(d.strip()).date()
                 for d in os.getenv("TRACK_CLOSURES", "").split(",") if d.strip()])
DB = Path(os.getenv("TRACK_DB", Path(__file__).resolve().parents[1] / "history.sqlite3"))
ENABLED = os.getenv("TRACK_ENABLED", "0" if os.getenv("RENDER") else "1") != "0"
SYMBOLS = sorted({s.strip().upper() for s in os.getenv("TRACK_SYMBOLS", "").split(",") if s.strip()})
if any(not s.endswith((".NS", ".BO")) for s in SYMBOLS):
    raise ValueError("Use .NS or .BO tickers")


def watchlist(day):
    if SYMBOLS:
        return SYMBOLS
    # Reproduce the draw after a restart and across the two cloud shifts.
    rng = random.Random("alphatrade-" + day.isoformat())
    chosen = rng.sample(sorted(set(stocks.values())), 6)
    return sorted(chosen[:3] + [s.replace(".NS", ".BO") for s in chosen[3:]])


HORIZONS = (5, 15, 30, 60)
BAR = timedelta(minutes=5)
PAGE_SIZE = 25
logger = logging.getLogger(__name__)
warnings = {}


def now():
    return datetime.now(IST)


def is_open(at):
    return (at.weekday() < 5 and time(9, 15) <= at.time() < time(15, 30)
            and at.date() not in HOLIDAYS)


def initialize():
    DB.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(DB)) as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS forecasts (
                ticker TEXT, origin TEXT, issued TEXT, minutes INTEGER,
                target TEXT, base REAL, predicted REAL, actual REAL,
                PRIMARY KEY(ticker, origin, minutes)
            );
            CREATE INDEX IF NOT EXISTS pending ON forecasts(ticker,target) WHERE actual IS NULL;
            CREATE INDEX IF NOT EXISTS recent ON forecasts(origin DESC,ticker,minutes);
        """)
        if "probability" not in {r[1] for r in db.execute("PRAGMA table_info(forecasts)")}:
            db.execute("ALTER TABLE forecasts ADD COLUMN probability REAL")


def broker_bars(symbol, origin, history=False):
    key = UPSTOX_ISIN_MAP[symbol.replace(".BO", ".NS")]
    if symbol.endswith(".BO"):
        key = key.replace("NSE_EQ|", "BSE_EQ|")
    path = quote(key, safe="") + "/minutes/5"
    if history:
        day = origin.date()
        path += f"/{day}/{day - timedelta(days=9)}"
    else:
        path = "intraday/" + path
    response = requests.get("https://api.upstox.com/v3/historical-candle/" + path, timeout=6)
    response.raise_for_status()
    rows = response.json()["data"]["candles"]
    bars = pd.DataFrame([r[:6] for r in rows],
                        columns=["Date", "Open", "High", "Low", "Close", "Volume"])
    bars["Date"] = pd.to_datetime(bars.Date, utc=True).dt.tz_convert(IST)
    return bars.set_index("Date")


def load_bars(symbol, origin):
    # Both feeds label bars by start time. Exclude open candles and post-close bars.
    frames = []
    try:
        daily = yf.Ticker(symbol).history(period="5d", interval="5m", auto_adjust=False,
                                          actions=False, timeout=6)
        if not daily.empty:
            daily.index = daily.index.tz_convert(IST)
            frames.append(daily[["Open", "High", "Low", "Close", "Volume"]])
    except Exception:
        logger.warning("Yahoo unavailable for %s", symbol)
    if not frames or (is_open(origin) and origin - BAR not in frames[0].index):
        for history in ([True, False] if not frames else [False]):
            try:
                extra = broker_bars(symbol, origin, history)
                if not extra.empty:
                    frames.append(extra)
            except Exception:
                logger.warning("Upstox unavailable for %s", symbol)
    if not frames:
        raise ValueError("No market data")
    bars = pd.concat(frames).dropna().sort_index(kind="stable")
    bars = bars.loc[~bars.index.duplicated(keep="last")]
    bars = bars.between_time("09:15", "15:25")
    bars = bars.loc[(bars.index <= origin - BAR) & (bars.index.minute % 5 == 0)]
    if bars.empty:
        raise ValueError("No completed candles")
    return bars.rename_axis("Date").reset_index()


def process(symbol, origin, predict):
    bars = load_bars(symbol, origin)
    prices = {stamp + BAR: float(price) for stamp, price in zip(bars.Date, bars.Close)
              if math.isfinite(price) and price > 0}
    with closing(sqlite3.connect(DB)) as db:
        due = db.execute("""SELECT DISTINCT target FROM forecasts
            WHERE ticker=? AND actual IS NULL AND target<=?""",
                         (symbol, origin.isoformat())).fetchall()
        with db:
            for (target,) in due:
                price = prices.get(datetime.fromisoformat(target))
                if price is not None:
                    db.execute("""UPDATE forecasts SET actual=?
                        WHERE ticker=? AND target=? AND actual IS NULL""",
                               (price, symbol, target))
        if symbol not in watchlist(origin.date()) or origin.time() < time(9, 20) or now() >= origin + timedelta(seconds=90):
            return
        if origin not in prices:
            raise ValueError("Latest completed candle unavailable")
        if db.execute("SELECT 1 FROM forecasts WHERE ticker=? AND origin=?",
                      (symbol, origin.isoformat())).fetchone():
            return
        if not is_open(now()):
            return
        estimates = predict(symbol, bars)
        issued = now()
        if not is_open(issued) or not origin <= issued < origin + timedelta(seconds=90):
            raise ValueError("Forecast arrived too late")
        rows = []
        for minutes in HORIZONS:
            target = origin + timedelta(minutes=minutes)
            if target.time() > time(15, 30):
                continue
            value = estimates[minutes]
            price, probability = value if isinstance(value, tuple) else (value, None)
            if probability is not None and not 0 <= probability <= 1:
                raise ValueError("Invalid prediction")
            if not math.isfinite(price) or price <= 0:
                raise ValueError("Invalid prediction")
            rows.append((symbol, origin.isoformat(), issued.isoformat(), minutes,
                         target.isoformat(), prices[origin], float(price), probability))
        with db:
            db.executemany("""INSERT OR IGNORE INTO forecasts
                (ticker,origin,issued,minutes,target,base,predicted,probability)
                VALUES (?,?,?,?,?,?,?,?)""", rows)


def tick(predict, stop, retry=False):
    at = now()
    if not is_open(at):
        return
    origin = at.replace(minute=at.minute // 5 * 5, second=0, microsecond=0)
    with closing(sqlite3.connect(DB)) as db:
        pending = {r[0] for r in db.execute(
            "SELECT DISTINCT ticker FROM forecasts WHERE actual IS NULL AND target<=?",
            (origin.isoformat(),))}
    symbols = set(watchlist(at.date())) | pending
    if retry:
        symbols.intersection_update(warnings)
    for symbol in sorted(symbols, key=lambda s: (s not in watchlist(at.date()), s)):
        if stop.is_set() or not is_open(now()):
            break
        try:
            process(symbol, origin, predict)
            warnings.pop(symbol, None)
        except Exception as exc:
            reason = str(exc)
            allowed = {"No market data", "No completed candles", "Latest completed candle unavailable",
                       "Forecast arrived too late", "Invalid prediction"}
            warnings[symbol] = reason if reason in allowed else "Forecast failed. Check the worker log."
            logger.exception("Tracking failed for %s", symbol)


def run(stop, predict, publish=None, end=None):
    retry = False
    while not stop.is_set() and (end is None or now() < end):
        try:
            tick(predict, stop, retry)
        except Exception:
            logger.exception("History cycle failed")
        if publish and (end is None or now() < end):
            publish()
        # Wake shortly after each five-minute boundary, even after sleep.
        at = now()
        elapsed = at.minute % 5 * 60 + at.second
        retry = bool(warnings) and is_open(at) and elapsed < 55
        delay = 25 if retry else 305 - elapsed
        if end is not None:
            delay = min(delay, max(0, (end - at).total_seconds()))
        if stop.wait(delay):
            break


def history(ticker, minutes, page):
    where, params = " WHERE 1=1", []
    if ticker:
        where += " AND ticker=?"
        params.append(ticker)
    if minutes:
        where += " AND minutes=?"
        params.append(minutes)
    with closing(sqlite3.connect(DB)) as db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN")
        symbols = set(watchlist(now().date())) | {r[0] for r in db.execute("SELECT DISTINCT ticker FROM forecasts")}
        query = """WITH results AS (SELECT *,
            CASE WHEN actual IS NOT NULL THEN
              ((predicted>base AND actual>base) OR (predicted<base AND actual<base)
                OR (predicted=base AND actual=base)) END AS correct,
            abs(predicted-actual)*100/actual AS error
            FROM forecasts""" + where + ") "
        stats = db.execute(query + """SELECT count(*) total, count(actual) scored,
            avg(correct)*100 accuracy, avg(error) mape FROM results""", params).fetchone()
        rows = db.execute(query + """SELECT * FROM results
            ORDER BY origin DESC,ticker,minutes LIMIT ? OFFSET ?""",
                          [*params, PAGE_SIZE, (page-1)*PAGE_SIZE]).fetchall()
    return dict(stats=dict(stats), rows=[dict(r) for r in rows], symbols=sorted(symbols),
                horizons=HORIZONS, page_size=PAGE_SIZE, enabled=ENABLED,
                market_open=is_open(now()), warnings=warnings.copy(), watchlist=watchlist(now().date()))
