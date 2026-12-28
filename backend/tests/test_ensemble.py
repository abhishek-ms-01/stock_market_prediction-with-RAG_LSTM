import unittest
from datetime import date
from unittest.mock import patch

import numpy as np
import pandas as pd

from prediction import ensemble
from prediction.archive import prior_news
from prediction.tracking import HORIZONS, IST


class EnsembleTest(unittest.TestCase):
    def setUp(self):
        dates = pd.date_range('2026-12-28 09:15', periods=50, freq='5min', tz=IST)
        v = 100+np.sin(np.arange(len(dates)))
        self.bars = pd.DataFrame(dict(Open=v, High=v+1, Low=v-1, Close=v+0.1,
                                      Volume=v*10), index=dates.rename('Date'))

    def test_prefix_and_news_cutoff(self):
        daily = {'2026-12-28': [100,-80,20], '2026-12-27': [2,1,1],
                 '2026-12-24': [4,-3,2]}
        news = prior_news(daily, date(2026,12,28))
        self.assertEqual(news, (0.5,0.5,2/12))
        x = ensemble.features(self.bars, news)
        np.testing.assert_allclose(x[:30], ensemble.features(self.bars.iloc[:30], news))
        self.assertTrue(np.isfinite(x).all())

    def test_hold_keeps_price_estimates(self):
        self.assertEqual(ensemble.signal(0.51), 'HOLD')
        self.assertEqual(ensemble.signal(0.40), 'DOWN')
        self.assertEqual(ensemble.signal(0.60), 'UP')
        self.assertGreater(ensemble.estimate(100,0.51,0.001), 100)

    @patch.object(ensemble, 'previous_headlines', return_value=(0,0,0))
    def test_saved_pairs(self, _):
        values = ensemble.predict('TCS.NS', self.bars.reset_index(), HORIZONS)
        self.assertEqual(set(values), set(HORIZONS))
        for price, p in values.values():
            self.assertTrue(0 <= p <= 1 and price > 0)
        historical = self.bars.copy()
        historical.index -= pd.Timedelta(days=30)
        with self.assertRaises(ValueError):
            ensemble.predict('TCS.NS', historical.reset_index(), HORIZONS)
