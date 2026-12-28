"""Rebuild and publish the four chronological daily benchmarks."""
import os
import sys
import json
import time
from pathlib import Path

os.environ['CUDA_VISIBLE_DEVICES'] = '-1'
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np
import pandas as pd
import tensorflow as tf
from sklearn.metrics import confusion_matrix, precision_score, recall_score, f1_score, roc_auc_score

from feature_engineering.create_features import create_final_dataset
from prediction.daily import ROOT, LOOKBACK, VARIANTS, prepare

OUT = ROOT/'outputs'
MODELS = ROOT/'models/daily'
SEED = 14


def fit(df, key, columns):
    tf.keras.backend.clear_session()
    tf.keras.utils.set_random_seed(SEED)
    splits, scaler = prepare(df, columns)
    train, y, _ = splits['train']
    val, vy, _ = splits['validation']
    test, ty, ix = splits['test']
    model = tf.keras.Sequential([
        tf.keras.Input((LOOKBACK,len(columns))),
        tf.keras.layers.LSTM(64),
        tf.keras.layers.Dense(32, activation='relu'),
        tf.keras.layers.Dense(1, activation='sigmoid')
    ])
    model.compile(optimizer=tf.keras.optimizers.Adam(0.005), loss='binary_crossentropy')
    history = model.fit(train, y, validation_data=(val, vy), shuffle=False, epochs=40,
                        batch_size=16, verbose=0, callbacks=[
                            tf.keras.callbacks.EarlyStopping(monitor='val_loss', patience=8,
                                                             restore_best_weights=True)])
    def accuracy(x, labels):
        return float(((model(x, training=False).numpy().ravel() > 0.5) == labels).mean())

    train_acc, val_acc = accuracy(train, y), accuracy(val, vy)
    start = time.perf_counter()
    scores = model(test, training=False).numpy().ravel()
    latency = (time.perf_counter()-start)*1000 / len(ty)
    pred = (scores > 0.5).astype(int)
    path = ROOT/'models/lstm_model.h5' if key == 'hybrid' else MODELS/f'{key}.keras'
    model.save(path, include_optimizer=False)
    (MODELS/f'{key}.json').write_text(json.dumps(dict(features=columns, scale=scaler.scale_.tolist(),
                                                       offset=scaler.min_.tolist()), indent=2)+'\n')
    result = {
        'Model Variant': VARIANTS[key][0], 'Features Count': len(columns),
        'Training': train_acc, 'Validation': val_acc, 'Accuracy': float((ty==pred).mean()),
        'Correct': int((ty==pred).sum()), 'Best epoch': int(np.argmin(history.history['val_loss']))+1,
        'Precision': float(precision_score(ty,pred,zero_division=0)),
        'Recall': float(recall_score(ty,pred,zero_division=0)),
        'F1-Score': float(f1_score(ty,pred,zero_division=0)),
        'ROC-AUC': float(roc_auc_score(ty,scores)) if len(set(ty))>1 else None,
        'Confusion Matrix': confusion_matrix(ty,pred,labels=[0,1]).tolist(),
        'Inference Latency (ms/sample)': round(latency,4)
    }
    return result, scores, splits


def evaluate_all_models():
    tf.config.experimental.enable_op_determinism()
    MODELS.mkdir(parents=True, exist_ok=True)
    df = create_final_dataset()
    old = pd.read_csv(OUT/'legacy_leaked_results.csv').set_index('Model Variant')
    results = []
    predictions = {}
    for key, (name, columns) in VARIANTS.items():
        result, scores, splits = fit(df, key, columns)
        result['Previous'] = float(old.loc[name,'Accuracy'])
        results.append(result)
        predictions[key] = scores
        print(name, result, flush=True)
    _, truth, ix = splits['test']
    dates = df.TargetDate.dt.strftime('%Y-%m-%d')
    periods = {k:dict(start=dates.iloc[i[0]], end=dates.iloc[i[-1]], count=len(i))
               for k, (_, _, i) in splits.items()}
    summary = dict(status='success', symbol='RELIANCE.NS', periods=periods, results=results,
                   alwaysUp=float(truth.mean()), alwaysDown=float(1-truth.mean()),
                   newsDays=int((df.Headline_count.iloc[ix]>0).sum()), seed=SEED)
    print(periods)
    pd.DataFrame(results).to_csv(OUT/'evaluation_results.csv',index=False)
    pd.DataFrame(dict(target=dates.iloc[ix].values, actual=truth, **predictions)).to_csv(
        OUT/'daily_test_predictions.csv',index=False)
    report = json.dumps(summary, indent=2, allow_nan=False)+'\n'
    (OUT/'benchmark.json').write_text(report)
    frontend = ROOT.parent/'frontend'
    if frontend.exists():
        (frontend/'data/benchmark.json').write_text(report)
        (frontend/'public/daily_test_predictions.csv').write_bytes((OUT/'daily_test_predictions.csv').read_bytes())
    return summary


if __name__ == '__main__':
    evaluate_all_models()
