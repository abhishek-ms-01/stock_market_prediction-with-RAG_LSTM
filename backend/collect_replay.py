"""Cache market data locally for a repeatable paired experiment."""
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from pathlib import Path
import json
import time
import requests

import pandas as pd
from backtest import prices, OUTPUT, gzip
from prediction.archive import aggregate, headlines
from prediction.tracking import stocks, watchlist

CACHE = Path("scratch/replay")


def collect():
    CACHE.mkdir(parents=True, exist_ok=True)
    end = pd.Timestamp(json.loads(gzip.decompress(OUTPUT.read_bytes()))['days'][0]).date()
    start = end - timedelta(days=100)

    def download(symbol):
        path = CACHE / (symbol + '.csv')
        if not path.exists():
            prices(symbol).to_csv(path)
    download('TCS.NS')
    ref = pd.read_csv(CACHE/'TCS.NS.csv', index_col=0, parse_dates=True)
    days = sorted(set(ref.index.date))[-60:]
    symbols = sorted({s for d in days for s in watchlist(d)})

    def history(pair):
        name, symbol = pair
        path = CACHE / (symbol + '.json')
        if path.exists():
            return
        time.sleep(1.5)
        try:
            items = list(headlines(name, start, end + timedelta(days=1)))
        except requests.RequestException as error:
            print('Unavailable', symbol, error, flush=True)
            return
        path.write_text(json.dumps(aggregate(items)))
        print(symbol, len(items), flush=True)

    with ThreadPoolExecutor(3) as pool:
        list(pool.map(download, symbols))
    for pair in stocks.items():
        history(pair)


if __name__ == "__main__":
    collect()
