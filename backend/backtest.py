"""Run from backend with python backtest.py to rebuild the separate 30-session snapshot."""
import gzip
import json
from datetime import time, timedelta
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd
import yfinance as yf
from sklearn.preprocessing import MinMaxScaler

from prediction.intraday import FEATURES, intraday_features, intraday_move
from prediction.tracking import BAR, HORIZONS, IST, now, watchlist

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT.parent / "frontend/data/backtest.json.gz"


@lru_cache(None)
def prices(symbol):
    raw = yf.Ticker(symbol).history(period="60d", interval="5m", auto_adjust=False, actions=False)
    return clean(raw)


def clean(raw):
    bars = raw[["Open", "High", "Low", "Close", "Volume"]].dropna().copy()
    bars.index = bars.index.tz_convert(IST)
    bars = bars.between_time("09:15", "15:25").sort_index()
    return bars.loc[~bars.index.duplicated() & (bars.index.minute % 5 == 0) & (bars.Close > 0)]


def samples(bars, day):
    # Four prior sessions plus the current session, as in the live five-day feed.
    dates = bars.index.date
    prior = sorted(set(dates[dates < day]))[-4:]
    if len(prior) < 4:
        raise ValueError(f"Not enough warm-up sessions for {day}")
    window = bars.loc[(dates >= prior[0]) & (dates <= day)]
    frame = intraday_features(window)
    values = frame[FEATURES].to_numpy()
    for i, start in enumerate(frame.index):
        origin = start + BAR
        if start.date() != day or origin.time() >= time(15, 30) or i < 4:
            continue
        scaler = MinMaxScaler().fit(values[:i+1])
        sequence = scaler.transform(values[i-4:i+1])
        yield origin, sequence, frame.Volatility.iloc[:i+1].mean(), float(frame.Close.iloc[i])


def replay(model, symbol, day, bars):
    batch = list(samples(bars, day))
    if not batch:
        raise ValueError(f"No usable data for {symbol} on {day}")
    scores = model(np.asarray([b[1] for b in batch], dtype=np.float32), training=False).numpy()[:, 0]
    rows = []
    for (origin, _, volatility, base), score in zip(batch, scores, strict=True):
        for minutes in HORIZONS:
            target = origin + timedelta(minutes=minutes)
            if target.time() > time(15, 30) or target - BAR not in bars.index:
                continue
            predicted = base * (1 + intraday_move(float(score), volatility, minutes))
            actual = float(bars.Close.at[target - BAR])
            rows.append([symbol, origin.isoformat(), None, minutes, target.isoformat(),
                         base, float(predicted), actual])
    return rows


def build():
    from tensorflow.keras.models import load_model
    model = load_model(ROOT / "models/lstm_model.h5", compile=False)
    at = now()
    # Use observed sessions so weekends and exchange holidays are excluded.
    reference = prices("TCS.NS")
    dates = sorted(set(reference.index[reference.index + BAR <= at].date))
    if at.time() < time(15, 30):
        dates = [d for d in dates if d < at.date()]
    days = dates[-30:]
    if len(days) != 30:
        raise ValueError("Missing reference sessions")
    rows = []
    for day in days:
        symbols = watchlist(day)
        if any(sum(s.endswith(suffix) for s in symbols) != 3 for suffix in (".NS", ".BO")):
            raise ValueError("Use the default random watchlist without TRACK_SYMBOLS")
        for symbol in symbols:
            result = replay(model, symbol, day, prices(symbol))
            if set(r[3] for r in result) != set(HORIZONS):
                raise ValueError(f"Incomplete horizon coverage for {symbol} on {day}")
            rows.extend(result)
        print(day, len(rows), flush=True)
    rows.sort(key=lambda row: row[1], reverse=True)
    snapshot = dict(updated=at.isoformat(), days=[d.isoformat() for d in reversed(days)],
                    horizons=HORIZONS, watchlist=[], warnings={}, records=rows)
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_bytes(gzip.compress(json.dumps(snapshot, allow_nan=False, separators=(',', ':')).encode()))


if __name__ == "__main__":
    build()
