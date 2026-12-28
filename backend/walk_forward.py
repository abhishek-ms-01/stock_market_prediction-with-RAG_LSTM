"""Run collect_replay.py first. Compare every original forecast with an expanding-window fit."""
import gzip
import json
from datetime import timedelta
from functools import lru_cache

import numpy as np
import pandas as pd
import tensorflow as tf
from xgboost import XGBClassifier

from backtest import clean, OUTPUT
from collect_replay import CACHE
from prediction.archive import prior_news
from prediction.ensemble import (LOOKBACK, MODELS, THRESHOLD, estimate, features, probabilities)
from prediction.tracking import BAR, HORIZONS, now, watchlist

RESULT = OUTPUT.with_name('ensemble.json.gz')


@lru_cache(None)
def market(symbol):
    return clean(pd.read_csv(CACHE/(symbol+'.csv'), index_col=0, parse_dates=True))


def dataset(days):
    keys, sequences, returns, bases, momentum = [], [], [], [], []
    for day in days:
        for symbol in watchlist(day):
            bars = market(symbol)
            dates = bars.index.date
            prior = sorted(set(dates[dates < day]))[-4:]
            if len(prior) != 4:
                raise ValueError(f'Missing warmup {symbol} {day}')
            bars = bars.loc[(dates >= prior[0]) & (dates <= day)]
            archive = CACHE/(symbol.replace('.BO','.NS')+'.json')
            daily = json.loads(archive.read_text()) if archive.exists() else {}
            x = features(bars, prior_news(daily, day))
            prices = bars.Close.astype(float).to_dict()
            for i in np.flatnonzero(bars.index.date == day):
                start = bars.index[i]
                base = prices[start]
                keys.append((symbol, (start+BAR).isoformat()))
                sequences.append(x[i+1-LOOKBACK:i+1])
                bases.append(base)
                momentum.append(int(np.sign(base-bars.Open.iloc[i])))
                returns.append([prices.get(start+timedelta(minutes=m), np.nan)/base-1
                                for m in HORIZONS])
    return keys, np.array(sequences), np.array(returns), np.array(bases), momentum


def fit(x, returns, seed):
    tf.keras.backend.clear_session()
    tf.keras.utils.set_random_seed(seed)
    # Unchanged prices have no up/down label. They still count in evaluation.
    moving = returns != 0
    y = (returns[moving] > 0).astype('float32')
    model = tf.keras.Sequential([tf.keras.Input(shape=x.shape[1:]),
                                 tf.keras.layers.LSTM(16), tf.keras.layers.Dense(1, activation='sigmoid')])
    model.compile(optimizer=tf.keras.optimizers.Adam(0.003), loss='binary_crossentropy')
    model.fit(x[moving], y, batch_size=256, epochs=4, verbose=0)
    tree = XGBClassifier(n_estimators=70, max_depth=3, learning_rate=0.05,
                         min_child_weight=30, reg_lambda=8, n_jobs=4, random_state=seed)
    tree.fit(x[moving, -1], y)
    return model, tree, float(np.mean(np.abs(returns)))


def build():
    tf.config.experimental.enable_op_determinism()
    original = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    test_days = sorted(original['days'])
    dates = sorted(set(market('TCS.NS').index.date))
    dates = [d for d in dates if str(d) <= test_days[-1]][-60:]
    if len(dates) != 60 or list(map(str, dates[-30:])) != test_days:
        raise ValueError('Rebuild the paired snapshot and refresh the cache first')
    keys, x, returns, bases, momentum = dataset(dates[4:])
    idx = {key:i for i,key in enumerate(keys)}
    stamps = np.array([t[:10] for _,t in keys])
    scores = {}
    folds = []
    MODELS.mkdir(exist_ok=True)
    for offset in range(0, 31, 5):
        block = test_days[offset:offset+5]
        cutoff = block[0] if block else '9999-12-31'
        train = stamps < cutoff
        test = np.isin(stamps, block)
        print('Training through', max(stamps[train]), 'testing', block, flush=True)
        if block:
            folds.append(dict(through=str(max(stamps[train])), days=block))
        for j,m in enumerate(HORIZONS):
            valid = train & np.isfinite(returns[:,j])
            model, tree, magnitude = fit(x[valid], returns[valid,j], 1000+offset+m)
            if not block:
                # Final production fits are never used for the historical comparison.
                model.save(MODELS/f'{m}.keras')
                tree.save_model(MODELS/f'{m}.ubj')
                (MODELS/f'{m}.json').write_text(json.dumps(dict(magnitude=magnitude, through=test_days[-1])))
                continue
            probs = probabilities(model, tree, x[test])
            for i,p in zip(np.flatnonzero(test), probs, strict=True):
                scores[i,m] = (estimate(bases[i], p, magnitude), p)
    results = []
    for s,o,_,m,t,b,old,a in original['records']:
        i = idx[s,o]
        if bases[i] != b or not np.isclose(b*(1+returns[i,HORIZONS.index(m)]), a, rtol=1e-10):
            raise ValueError(f'Price mismatch {s} {o} {m}')
        pred, p = scores[i,m]
        results.append([s,o,None,m,t,b,pred,a,old,p,momentum[i]])
    report = dict(original, updated=now().isoformat(), records=results, folds=folds,
                  threshold=THRESHOLD, news_rows=sum(x[idx[s,o],-1,-1]>0 for s,o,*_ in results))
    report['news_rows'] = int(report['news_rows'])
    RESULT.write_bytes(gzip.compress(json.dumps(report,allow_nan=False,separators=(',',':')).encode()))
    for horizon in (0,*HORIZONS):
        group = [r for r in results if not horizon or r[3]==horizon]
        b,p,a,old,prob,mom = np.array([r[5:] for r in group]).T
        actual = np.sign(a-b)
        hit = np.sign(p-b)==actual
        active = np.maximum(prob,1-prob)>=THRESHOLD
        print(horizon,len(group),dict(old=np.mean(np.sign(old-b)==actual),new=hit.mean(),
              up=np.mean(actual==1),down=np.mean(actual==-1),momentum=np.mean(actual==mom),
              reversal=np.mean(actual==-mom),coverage=active.mean(),selective=hit[active].mean(),
              mape=np.mean(abs(p-a)/a)))


if __name__ == '__main__':
    build()
