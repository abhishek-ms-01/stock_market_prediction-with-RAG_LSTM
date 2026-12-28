import json
import unittest

import numpy as np
import pandas as pd
from tensorflow.keras.models import load_model

from feature_engineering.create_features import engineer, news_at
from prediction.daily import ROOT, LOOKBACK, VARIANTS, prepare


class DailyBenchmarkTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.df = pd.read_csv(ROOT/'data/final_dataset.csv', parse_dates=['Date', 'TargetDate'])

    def test_no_future_news_or_targets(self):
        stock = pd.read_csv(ROOT/'data/stock_with_indicators.csv').rename(columns={'Unnamed: 0':'Date'})
        stock.Date = pd.to_datetime(stock.Date)
        news = pd.read_csv(ROOT/'data/reliance_headline_scores.csv', parse_dates=['published'])
        self.assertEqual(news_at(news, news.published.min())[-1], 0)
        cutoff = self.df.Date.iloc[100]
        prefix = engineer(stock[stock.Date <= cutoff], news[news.published < cutoff])
        self.assertTrue(pd.isna(prefix.Target.iloc[-1]))
        self.assertTrue(pd.isna(self.df.Target.iloc[-1]))
        np.testing.assert_allclose(prefix[VARIANTS['hybrid'][1]],
                                   self.df[VARIANTS['hybrid'][1]].iloc[:101], atol=1e-10)

    def test_retrieval_does_not_fall_back_to_future_articles(self):
        from rag.time_aware_rag import TimeAwareFinancialRAG
        engine = TimeAwareFinancialRAG.__new__(TimeAwareFinancialRAG)
        engine.is_indexed = True
        engine.df = pd.DataFrame(dict(parsed_date=pd.to_datetime(['2026-01-01'], utc=True)))
        # There is no index to search. These cutoffs must return before querying it.
        self.assertEqual(engine.retrieve("earnings", target_date="2023-01-01"), [])
        self.assertEqual(engine.retrieve("earnings", target_date="invalid"), [])

    def test_partitions_and_scaling(self):
        cols = VARIANTS['hybrid'][1]
        splits, scaler = prepare(self.df, cols)
        train, validation, test = (splits[k][2] for k in ('train','validation','test'))
        self.assertLess(train[-1]+1, validation[0]-LOOKBACK+1)
        self.assertLess(validation[-1]+1, test[0]-LOOKBACK+1)
        self.assertEqual(test[-1]+1, len(self.df)-1)
        changed = self.df.copy()
        changed.loc[validation[0]:,'RSI'] = 9999
        changed['Momentum_Factor'] = changed.Target
        changed['Target'] = 1
        other, new_scaler = prepare(changed, cols)
        np.testing.assert_equal(scaler.scale_, new_scaler.scale_)
        np.testing.assert_equal(splits['train'][0], other['train'][0])
        np.testing.assert_equal(splits['train'][1], other['train'][1])

    def test_saved_models_reproduce_test_predictions(self):
        from main import get_benchmark_results
        report = get_benchmark_results()
        csv = pd.read_csv(ROOT/'outputs/daily_test_predictions.csv')
        self.assertEqual(len(report['results']), 4)
        for key,(name,cols) in VARIANTS.items():
            with self.subTest(model=key):
                splits, scaler = prepare(self.df, cols)
                x, y, ix = splits['test']
                model_path = ROOT/'models/lstm_model.h5' if key == 'hybrid' else ROOT/f'models/daily/{key}.keras'
                model = load_model(model_path, compile=False)
                meta = json.loads((ROOT/f'models/daily/{key}.json').read_text())
                np.testing.assert_allclose(scaler.scale_, meta['scale'])
                np.testing.assert_allclose(scaler.min_, meta['offset'])
                np.testing.assert_array_equal(csv.actual, y)
                np.testing.assert_array_equal(csv.target, self.df.TargetDate.iloc[ix].dt.strftime('%Y-%m-%d'))
                scores = model(x, training=False).numpy().ravel()
                np.testing.assert_allclose(scores, csv[key], atol=1e-5)
                result = next(r for r in report['results'] if r['Model Variant']==name)
                self.assertAlmostEqual(result['Accuracy'], float(((scores>.5)==y).mean()))
                self.assertEqual(result['Correct'], np.trace(result['Confusion Matrix']))
