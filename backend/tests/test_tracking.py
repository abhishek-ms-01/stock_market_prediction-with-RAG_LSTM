import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from threading import Event
from unittest.mock import patch, Mock

import numpy as np
import pandas as pd

from prediction import tracking as t


class TrackingTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        config = patch.multiple(t, DB=Path(tmp.name)/"history.db", SYMBOLS=["TCS.NS"], warnings={})
        config.start()
        self.addCleanup(config.stop)
        t.initialize()
        self.at = datetime(2026, 12, 18, 10, 0, tzinfo=t.IST)
        self.predict = Mock(return_value={m: 101.0 for m in t.HORIZONS})

    def cycle(self, at, values):
        bars = pd.DataFrame({"Date": [d-t.BAR for d in values], "Close": list(values.values())})
        with patch.object(t, 'now', return_value=at), patch.object(t,'load_bars',return_value=bars):
            t.tick(self.predict, Event())
        return t.history("",0,1)

    def test_closed(self):
        for date in ['2026-12-19T10:00','2026-12-25T10:00','2026-12-18T09:14','2026-12-18T15:30']:
            at = datetime.fromisoformat(date).replace(tzinfo=t.IST)
            with patch.object(t, 'now', return_value=at), patch.object(t,'load_bars') as load:
                t.tick(self.predict, Event())
                load.assert_not_called()

    def test_exact_scoring_and_restart(self):
        self.cycle(self.at,{self.at:100})
        t.initialize()
        result = self.cycle(self.at,{self.at:100})
        self.predict.assert_called_once()
        self.assertEqual(result['stats']['total'],4)
        later = self.at + 3*t.BAR
        result = self.cycle(later,{later:98})
        self.assertIsNone(result['rows'][4]['correct'])
        result = self.cycle(later,{self.at+t.BAR:102,later:105})
        self.assertEqual(result['stats']['scored'],2)
        self.assertEqual(result['stats']['accuracy'],50)
        self.assertAlmostEqual(t.history("TCS.NS",5,1)['stats']['mape'],100/102)
        self.assertEqual(result['rows'][5]['actual'],98)

    def test_close_and_next_session(self):
        at = self.at.replace(hour=15, minute=25)
        self.assertEqual(self.cycle(at,{at:100})['stats']['total'],1)
        monday = self.at.replace(day=21,hour=9,minute=15)
        self.assertEqual(self.cycle(monday,{at+t.BAR:101})['stats']['accuracy'],100)

    def test_real_model(self):
        import main
        self.at = self.at.replace(day=28)
        v = 100+np.sin(np.arange(80))
        bars = pd.DataFrame(dict(Date=pd.date_range(end=self.at-t.BAR, periods=80, freq="5min"),
                                 Open=v, High=v+1, Low=v-1, Close=v, Volume=v*10))
        session = dict(is_market_open=True, market_status='',market_status_message='',
                       forecast_target='',next_session_date='')
        with patch.object(main.ensemble,'previous_headlines',return_value=(0,0,0)), patch.object(t,'now',return_value=self.at), \
                patch.object(main,'check_market_session_status',return_value=session):
            prices = main.predict_batch('TCS.NS',bars)
            for m in t.HORIZONS:
                manual = main._forecast('TCS.NS',f'{m}m',False,bars)
                self.assertAlmostEqual(prices[m][0],manual['target_price'])
                self.assertAlmostEqual(prices[m][1],manual['score'])

    def test_daily_draw(self):
        with patch.object(t, 'SYMBOLS', []):
            day = self.at.date()
            draw = t.watchlist(day)
            self.assertEqual(draw, t.watchlist(day))
            self.assertNotEqual(draw, t.watchlist(day + timedelta(days=3)))
            self.assertEqual(len({s.split('.')[0] for s in draw}), 6)
            self.assertEqual(sum(s.endswith('.BO') for s in draw), 3)
            self.assertEqual(sum(s.endswith('.NS') for s in draw), 3)

    def test_cloud_roundtrip(self):
        import cloud
        with patch.object(cloud, 'STORE', t.DB.parent):
            self.predict.return_value = {m:(101.0, 0.52) for m in t.HORIZONS}
            before = self.cycle(self.at, {self.at: 100})
            cloud.snapshot()
            t.DB.unlink()
            cloud.restore()
            self.assertEqual(t.history("", 0, 1)['rows'], before['rows'])
            t.SYMBOLS = ['INFY.BO']
            at = self.at + t.BAR
            after = self.cycle(at, {at: 102})
            self.assertEqual(after['stats']['scored'], 1)
            self.assertEqual(after['stats']['total'], 8)

    def test_late_worker_picks_remaining_session(self):
        import cloud
        self.assertEqual(cloud.window(self.at.replace(hour=14, minute=59))[1].time(),
                         t.time(15, 30))
        self.assertEqual(cloud.window(self.at.replace(hour=8))[0].time(), t.time(9, 15))
        self.assertIsNone(cloud.window(self.at.replace(day=25)))
        self.assertIsNone(cloud.window(self.at.replace(hour=16)))

    def test_fallback_never_uses_open_or_postmarket_bar(self):
        idx = [self.at-t.BAR*2, self.at-t.BAR, self.at,
               (self.at-timedelta(days=1)).replace(hour=15,minute=30)]
        bars = pd.DataFrame(dict(Open=1,High=3,Low=1,Close=[1,2,3,3],Volume=1),index=idx)
        with patch.object(t.yf, "Ticker") as provider, patch.object(t, "broker_bars",return_value=bars):
            provider.return_value.history.return_value = bars.iloc[:1]
            result = t.load_bars("TCS.BO",self.at)
            self.assertEqual(list(result.Close),[1,2])

    def test_waiting_checkpoint_is_not_a_prediction(self):
        import cloud,json
        with patch.object(cloud, "STORE", t.DB.parent):
            cloud.snapshot("waiting")
            meta = json.loads((t.DB.parent/"index.json").read_text())
            self.assertEqual((meta["today"],meta["months"],meta["state"]),(0,[],"waiting"))
