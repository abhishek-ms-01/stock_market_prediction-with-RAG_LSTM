import unittest
from datetime import date

import numpy as np
import pandas as pd

from backtest import IST, replay, samples


class ConstantModel:
    def __call__(self, sequences, training):
        self.output = np.full((len(sequences), 1), 0.7)
        return self

    def numpy(self):
        return self.output


class ReplayTests(unittest.TestCase):
    def setUp(self):
        self.day = date(2026, 12, 18)
        index = [stamp for d in range(14, 19) for stamp in
                 pd.date_range(f"2026-12-{d} 09:15", periods=75, freq="5min", tz=IST)]
        close = 100 + np.sin(np.arange(len(index)))
        self.bars = pd.DataFrame(dict(Open=100, High=102, Low=98, Close=close,
                                      Volume=1000), index=index)

    def test_future_bars_cannot_change_input_or_volatility(self):
        first = next(samples(self.bars, self.day))
        truncated = next(samples(self.bars.iloc[:-74], self.day))
        np.testing.assert_allclose(first[1], truncated[1])
        self.assertAlmostEqual(first[2], truncated[2])
        self.assertEqual(first[1].shape, (5, 16))

    def test_only_exact_closes_inside_session_are_scored(self):
        bars = self.bars.drop(self.bars.index[-74])
        rows = replay(ConstantModel(), "TEST.NS", self.day, bars)
        first = [r for r in rows if r[1][11:16] == "09:20"]
        self.assertEqual([r[3] for r in first], [15, 30, 60])
        self.assertEqual(first[0][-1], self.bars.Close.iloc[-72])
        self.assertTrue(all(r[2] is None and r[4][11:16] <= "15:30" for r in rows))
