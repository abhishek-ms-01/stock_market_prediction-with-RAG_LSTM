"""GitHub Actions worker. Persist only forecast records on the data branch."""
import json
import os
import sqlite3
import subprocess
import sys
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
            db.executemany("INSERT OR IGNORE INTO forecasts VALUES(?,?,?,?,?,?,?,?)",
                           json.loads(path.read_text()))


def snapshot():
    at = t.now()
    with closing(sqlite3.connect(t.DB)) as db:
        for (month,) in db.execute("SELECT DISTINCT substr(origin,1,7) FROM forecasts"):
            records = db.execute("""SELECT ticker,origin,issued,minutes,target,base,predicted,actual
                FROM forecasts WHERE substr(origin,1,7)=?
                ORDER BY origin DESC,ticker,minutes""", (month,)).fetchall()
            (STORE / (month + ".json")).write_text(
                "[\n" + ",\n".join(json.dumps(r, allow_nan=False) for r in records) + "\n]\n")
    meta = dict(updated=at.isoformat(), watchlist=t.watchlist(at.date()), horizons=t.HORIZONS,
                warnings={s: "Waiting for fresh market data" for s in t.warnings},
                months=sorted([p.stem for p in STORE.glob("????-??.json")], reverse=True))
    (STORE / "index.json").write_text(json.dumps(meta, indent=2) + "\n")


def publish():
    snapshot()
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


def main():
    shift = os.environ["SHIFT"]
    at = t.now()
    start = at.replace(hour=9, minute=15, second=0, microsecond=0)
    change = start.replace(hour=12, minute=35)
    start, end = {"morning": (start, change),
                  "afternoon": (change, start.replace(hour=15, minute=30)),
                  "verify": (at, at)}[shift]
    if sys.argv[1] == "wait":
        if shift != "verify":
            if not t.is_open(start) or at >= end:
                print("Outside regular trading session")
                return
            time.sleep(max(0, (start - at).total_seconds()))
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            print("active=yes", file=output)
        return

    git("config", "user.name", "github-actions[bot]")
    git("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com")
    restore()
    if shift == "verify":
        git("push", "--dry-run", "origin", "HEAD:forecast-data")
        print("Read history and checked remote access. No forecasts generated.")
        return
    from main import predict_batch
    t.run(Event(), predict_batch, publish, end)


if __name__ == "__main__":
    main()
