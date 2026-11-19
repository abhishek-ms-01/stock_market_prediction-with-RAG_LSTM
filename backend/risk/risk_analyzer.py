import numpy as np

def calculate_stock_risk_metrics(return_series: np.ndarray, prediction_prob: float = 0.50) -> dict:
    """
    Computes Volatility Score, VaR (95%), Annualized Sharpe Ratio, Expected Return,
    Risk Score, and Risk Level.
    """
    if return_series is None or len(return_series) == 0:
        volatility = 0.015
        mean_return = 0.0005
    else:
        # Clean NaNs and Infinities
        valid_returns = return_series[np.isfinite(return_series)]
        if len(valid_returns) == 0:
            volatility = 0.015
            mean_return = 0.0005
        else:
            volatility = float(np.std(valid_returns))
            mean_return = float(np.mean(valid_returns))

    if volatility <= 0:
        volatility = 0.015

    # 1. Parametric 1-Day Value at Risk (VaR 95% confidence level)
    # 95% 1-tailed critical Z-score = 1.645
    var_95 = 1.645 * volatility

    # 2. Annualized Sharpe Ratio (Rf = 6.5% annual risk-free rate, 252 trading days)
    rf_daily = 0.065 / 252.0
    daily_sharpe = (mean_return - rf_daily) / (volatility + 1e-9)
    annualized_sharpe = daily_sharpe * np.sqrt(252.0)

    # 3. Expected Return Calculation (% movement scaled by prediction signal)
    expected_return = (prediction_prob - 0.50) * 2.0 * volatility * np.sqrt(5.0) * 100.0

    # 4. Composite Risk Score: Function of volatility and signal divergence
    risk_score_raw = volatility * 10.0 + abs(0.50 - prediction_prob) * 2.0
    if risk_score_raw < 0.25:
        risk_level = "Low Risk 🟢"
    elif risk_score_raw < 0.50:
        risk_level = "Medium Risk 🟡"
    else:
        risk_level = "High Risk 🔴"

    return {
        "volatility_score": round(volatility, 4),
        "var_95": round(float(var_95), 4),
        "sharpe_ratio": round(float(annualized_sharpe), 3),
        "expected_return_pct": round(float(expected_return), 2),
        "risk_score": round(float(risk_score_raw), 4),
        "risk_level": risk_level
    }
