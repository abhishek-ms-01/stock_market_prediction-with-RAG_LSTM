"""Shared, causal intraday inputs and per-horizon LSTM + boosted tree inference."""
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd

from prediction.intraday import calculate_rsi

MODELS = Path(__file__).resolve().parents[1] / 'models' / 'ensemble'
THRESHOLD = 0.55
LOOKBACK = 8


def features(bars, news):
    """One row per completed candle. All news values are known before today's open."""
    c, h, l, v = (bars[k].astype(float) for k in ('Close', 'High', 'Low', 'Volume'))
    session = bars.index.date
    prev = c.shift()
    tr = pd.concat([h-l, (h-prev).abs(), (l-prev).abs()], axis=1).max(axis=1)
    vwap = (((h+l+c)/3*v).groupby(session).cumsum() /
            v.groupby(session).cumsum().replace(0, np.nan)).fillna(c)
    mean, std = c.rolling(20).mean(), c.rolling(20).std()
    frame = pd.DataFrame({
        'return': c.pct_change()*1000, 'r3': c.pct_change(3)*500,
        'r12': c.pct_change(12)*250, 'body': (c/bars.Open-1)*1000,
        'atr': tr.rolling(14).mean()/c*1000,
        'vwap_gap': (c/vwap-1)*200,
        'bollinger_position': (c-mean)/(2*std+1e-8),
        'bollinger_width': 4*std/mean*100,
        'rsi': calculate_rsi(c)/50-1,
        'volume': v/v.rolling(20).mean().clip(lower=1)-1,
        'close_location': (2*c-h-l)/(h-l+1e-8),
        'clock': (bars.index.hour*60+bars.index.minute-555)/375,
        'sentiment': news[0], 'event_rate': news[1], 'news_volume': news[2]
    }, index=bars.index)
    return frame.clip(-6, 6).fillna(0).to_numpy(dtype=np.float32)


def probabilities(lstm, tree, x):
    deep = lstm(x, training=False).numpy().ravel()
    boosted = tree.predict_proba(x[:, -1, :])[:, 1]
    return 0.4*deep.astype(float) + 0.6*boosted.astype(float)


def estimate(base, probability, magnitude):
    return base * (1 + (2*probability-1)*magnitude)


def signal(probability):
    if max(probability, 1-probability) < THRESHOLD:
        return 'HOLD'
    return 'UP' if probability > 0.5 else 'DOWN'


@lru_cache(maxsize=128)
def previous_headlines(ticker, day):
    from datetime import timedelta
    from prediction.archive import aggregate, headlines, prior_news
    from prediction.universe import stocks
    import logging

    company = next((name for name, symbol in stocks.items()
                    if symbol == ticker.replace('.BO', '.NS')), None)
    if company:
        try:
            return prior_news(aggregate(headlines(company, day-timedelta(days=3), day)), day)
        except Exception:
            logging.warning('No headline feed for %s on %s', ticker, day)
    return (0., 0., 0.)


@lru_cache(None)
def load_pair(minutes):
    import json
    from tensorflow.keras.models import load_model
    from xgboost import XGBClassifier

    model = load_model(MODELS/f'{minutes}.keras', compile=False)
    tree = XGBClassifier(n_jobs=1)
    tree.load_model(MODELS/f'{minutes}.ubj')
    meta = json.loads((MODELS/f'{minutes}.json').read_text())
    return model, tree, meta


def predict(ticker, bars, horizons):
    frame = bars.set_index('Date')
    if len(frame) < 20 or not frame.index.is_monotonic_increasing:
        raise ValueError('Insufficient ordered candles')
    day = frame.index[-1].date()
    x = features(frame, previous_headlines(ticker, day))[-LOOKBACK:][None, :, :]
    price = float(frame.Close.iloc[-1])
    forecasts = {}
    for minutes in horizons:
        model, tree, meta = load_pair(minutes)
        if str(day) <= meta['through']:
            raise ValueError('Use walk-forward models for historical forecasts')
        p = float(probabilities(model, tree, x)[0])
        forecasts[minutes] = (estimate(price, p, meta['magnitude']), p)
    return forecasts
