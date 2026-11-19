import pandas as pd
from risk.risk_analyzer import calculate_stock_risk_metrics

class PortfolioRecommendationEngine:
    """
    IEEE Research Component: Portfolio Intelligence & Recommendation Ranking Engine.
    Evaluates multiple NSE stocks and ranks them into BUY, HOLD, or SELL categories
    based on prediction confidence, expected return, and risk score.
    """

    def rank_portfolio(self, stock_forecasts: list) -> pd.DataFrame:
        """
        Input: list of dicts [{'ticker': 'RELIANCE.NS', 'prob': 0.85, 'returns': np.array([])}]
        Output: Ranked DataFrame with BUY / HOLD / SELL recommendations.
        """
        results = []
        for item in stock_forecasts:
            ticker = item.get("ticker", "N/A")
            prob = float(item.get("prob", 0.50))
            returns = item.get("returns", None)

            risk_metrics = calculate_stock_risk_metrics(returns, prob)
            exp_ret = risk_metrics["expected_return_pct"]
            vol_score = risk_metrics["volatility_score"]
            risk_lvl = risk_metrics["risk_level"]

            # Decision Logic
            if prob >= 0.60 and exp_ret > 0.4:
                recommendation = "BUY 🟢"
                signal = "Buy"
                weight = min(0.35, max(0.10, prob * 0.35))
            elif prob <= 0.40 or exp_ret < -0.4:
                recommendation = "SELL 🔴"
                signal = "Sell"
                weight = 0.0
            else:
                recommendation = "HOLD 🟡"
                signal = "Hold"
                weight = 0.10

            results.append({
                "Ticker": ticker,
                "Stock Ticker": ticker,
                "Pred Prob": round(prob, 4),
                "Volatility": round(vol_score, 4),
                "Signal": signal,
                "Confidence": f"{max(prob, 1.0 - prob):.2%}",
                "Expected Return (%)": f"{exp_ret:+.2f}%",
                "Weight Allocation": f"{round(weight * 100, 1)}%",
                "Risk Rating": risk_lvl,
                "Recommendation": recommendation
            })

        df_rank = pd.DataFrame(results)
        return df_rank
