"""Score the final unlabeled daily window using the benchmark's saved scaler."""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from tensorflow.keras.models import load_model

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from prediction.daily import ROOT, LOOKBACK


def predict_latest():
    metadata = json.loads((ROOT/'models/daily/hybrid.json').read_text())
    df = pd.read_csv(ROOT/'data/final_dataset.csv')
    x = df[metadata['features']].tail(LOOKBACK).to_numpy()
    scaled = x * np.array(metadata['scale']) + np.array(metadata['offset'])
    model = load_model(ROOT/'models/lstm_model.h5', compile=False)
    score = float(model(scaled[None].astype('float32'), training=False).numpy()[0, 0])
    return df.Date.iloc[-1], score


if __name__ == '__main__':
    day, score = predict_latest()
    print('Historical window ending', day, 'next session:', 'UP' if score > .5 else 'FLAT OR DOWN', score)
