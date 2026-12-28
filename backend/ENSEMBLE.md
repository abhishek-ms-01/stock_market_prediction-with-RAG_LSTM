# Intraday evaluation

The original model and prices remain in `frontend/data/backtest.json.gz`. History reads
`ensemble.json.gz`, which carries the earlier price, new price, up score and last candle direction on each row.
Only the separate forecast-data branch supplies live history.

## Experiment

The 60 available TCS.NS trading sessions ended on 24 December 2026.
Four sessions warm up indicators. The first fit uses 26 sessions. Six successive five-session
blocks cover 12 November through 24 December. Each fit sees only earlier sessions and only exact
within-session targets. The last fit uses all 56 eligible sessions for future inference only.
Each date draws three NSE and three BSE listings from the supported universe using a date seed.
The 49,027 evaluation keys, base prices and actual prices match the old snapshot exactly.

Each horizon fits an eight-candle LSTM and an XGBoost classifier on the latest candle's indicators.
The up score is 40% LSTM and 60% XGBoost. Flat targets are excluded from binary training and
included in scoring. The price estimate multiplies the base by 1 + (2 × score − 1) × mean absolute
training return for the horizon. A score below 55% in both directions yields HOLD.
Directional accuracy counts exact sign matches on all forecasts. The secondary metric excludes
HOLD and reports its denominator. Scores are uncalibrated.

Google News RSS headline dates are converted to IST. Only the three preceding calendar days
contribute VADER sentiment, event keyword rate and headline count. The first nine companies
used shorter search windows. Other searches used a single window due to feed limits.
SBI Life was rate limited. Missing news uses zeros. Headlines were present on 38,468 forecasts.
Retrospective search can omit or revise articles. This is not a point-in-time news archive.
Overlapping targets are correlated and the evaluation period was already used by the old model
comparison. Use subsequent live sessions to assess generalization.

## Rebuilding

From backend, install requirements and run `python -m unittest discover -s tests -v`.
For a fresh period use an empty scratch/replay cache, run `python backtest.py` to create a
paired baseline, then `python collect_replay.py` and `python walk_forward.py`.
The last step rebuilds the comparison and saved production models. Keep the old snapshot
when repeating the same comparison. Provider history rolls forward and RSS search changes,
so a later download will not reproduce this historical run exactly.
