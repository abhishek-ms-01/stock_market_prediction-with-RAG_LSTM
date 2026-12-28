"""Leakage-safe windows shared by the daily benchmark and predictor."""
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler

from prediction.intraday import FEATURES

ROOT = Path(__file__).resolve().parents[1]
LOOKBACK = 5
BLOCK = 42
VARIANTS = {
    'technical': ('LSTM Only (Technical)', FEATURES[:8]),
    'sentiment': ('LSTM + Sentiment', FEATURES[:8]+['Sentiment']),
    'event': ('LSTM + Event Detection', FEATURES[:8]+['Event']),
    'hybrid': ('Hybrid Time-Aware RAG-LSTM', FEATURES),
}


def prepare(df, columns):
    if not df.Date.is_monotonic_increasing or df.Date.duplicated().any():
        raise ValueError('Unordered daily observations')
    # Recompute from prices, even when given a file with stale labels or momentum.
    frame = df.copy()
    frame['Momentum_Factor'] = (frame.Close.diff() > 0).astype(int)
    ends = np.arange(LOOKBACK-1, len(frame)-1)
    # Purge five origins between blocks. Even the last training target precedes
    # the first input candle of the following block.
    train_n = len(ends) - 2*(BLOCK+LOOKBACK)
    if train_n < BLOCK:
        raise ValueError('Insufficient training history')
    partitions = {'train': ends[:train_n], 'validation': ends[-2*BLOCK-LOOKBACK:-BLOCK-LOOKBACK],
                  'test': ends[-BLOCK:]}
    scaler = MinMaxScaler().fit(frame[columns].iloc[:train_n+LOOKBACK-1])
    values = scaler.transform(frame[columns]).astype('float32')
    closes = frame.Close.to_numpy()
    splits = {}
    for name, ix in partitions.items():
        x = np.stack([values[i+1-LOOKBACK:i+1] for i in ix])
        y = (closes[ix+1] > closes[ix]).astype(int)
        splits[name] = (x, y, ix)
    return splits, scaler
