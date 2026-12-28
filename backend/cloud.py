"""GitHub Actions worker. Persist only forecast records on the data branch."""
import json
import os
import sqlite3
import subprocess
from datetime import timedelta
import time
from contextlib import closing
from pathlib import Path
from threading import Event

from prediction import tracking as t

STORE = Path(__file__).resolve().parents[1] / "history-store"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=STORE, text=True).strip()


def restore():
    t.initialize()
    # Include previous months for overnight and holiday settlement.
    with closing(sqlite3.connect(t.DB)) as db, db:
        for path in sorted(STORE.glob("????-??.json"))[-2:]:
            rows = json.loads(path.read_text())
            db.executemany("INSERT OR IGNORE INTO forecasts VALUES(?,?,?,?,?,?,?,?,?)",
                           (r[:8] + [r[9] if len(r) > 9 else None] for r in rows))


def snapshot(state="running"):
    at = t.now()
    with closing(sqlite3.connect(t.DB)) as db:
        for (month,) in db.execute("SELECT DISTINCT substr(origin,1,7) FROM forecasts"):
            records = db.execute("""SELECT ticker,origin,issued,minutes,target,base,predicted,actual,NULL,probability
                FROM forecasts WHERE substr(origin,1,7)=?
                ORDER BY origin DESC,ticker,minutes""", (month,)).fetchall()
            (STORE / (month + ".json")).write_text(
                "[\n" + ",\n".join(json.dumps(r, allow_nan=False) for r in records) + "\n]\n")
        count, latest = db.execute("SELECT COUNT(*), MAX(origin) FROM forecasts WHERE origin>=?",
                                   (at.date().isoformat(),)).fetchone()
    meta = dict(updated=at.isoformat(), state=state, today=count, latest=latest,
                run_id=os.getenv("GITHUB_RUN_ID"), watchlist=t.watchlist(at.date()), horizons=t.HORIZONS,
                warnings=t.warnings.copy(),
                months=sorted([p.stem for p in STORE.glob("????-??.json")], reverse=True))
    (STORE / "index.json").write_text(json.dumps(meta, indent=2) + "\n")


def publish(state="running"):
    snapshot(state)
    git("add", "--", "*.json")
    if git("diff", "--cached", "--name-only"):
        git("commit", "-qm", "Update forecast history [skip ci]")
    for attempt in range(3):
        try:
            git("push", "origin", "HEAD:forecast-data")
            return
        except subprocess.CalledProcessError:
            if attempt == 2:
                raise
            time.sleep(5)


def window(at):
    opening = at.replace(hour=9, minute=15, second=0, microsecond=0)
    handoff = opening.replace(hour=11, minute=17, second=30)
    close = opening.replace(hour=15, minute=30)
    if not t.is_open(opening) or at >= close:
        return None
    return opening, handoff if at < handoff else close


def summary(message):
    print(message)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as file:
            print(message, file=file)


def main():
    at = t.now()
    verify = os.getenv("SHIFT") == "verify"
    session = window(at)
    if not verify and not session:
        summary(f"No regular session remaining at {at.isoformat()}.")
        return
    git("config", "user.name", "github-actions[bot]")
    git("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com")
    restore()
    if verify:
        # Read recent completed bars without issuing or simulating a forecast.
        for symbol in t.watchlist(at.date()):
            try:
                bars = t.load_bars(symbol, at)
                summary(f"{symbol}: {len(bars)} bars, last close {bars.Date.iloc[-1] + t.BAR}")
            except Exception as error:
                print(type(error).__name__, symbol)
                t.warnings[symbol] = "Could not read completed candles"
        publish("checked")
        if len(t.warnings) == len(t.watchlist(at.date())):
            raise RuntimeError("No symbol returned historical data")
        summary("Feed and checkpoint check finished. No forecasts generated.")
        return
    opening, end = session
    if at < opening:
        publish("waiting")
        summary(f"Armed for {opening.isoformat()}. No collection before the open.")
        time.sleep(max(0, (opening - t.now()).total_seconds()))
    from main import predict_batch
    started = t.now()
    summary(f"Tracking from {started.isoformat()} to {end.isoformat()}")
    t.run(Event(), predict_batch, publish, end)
    with closing(sqlite3.connect(t.DB)) as db:
        issued = db.execute("SELECT count(*) FROM forecasts WHERE issued>=?",
                            (started.isoformat(),)).fetchone()[0]
    summary(f"New forecast rows: {issued}")
    if issued == 0 and end - started > timedelta(minutes=10):
        publish("failed")
        raise RuntimeError("No forecasts saved during this collection window")
    publish("handoff" if end.hour == 11 else "closed")


if __name__ == "__main__":
    main()
