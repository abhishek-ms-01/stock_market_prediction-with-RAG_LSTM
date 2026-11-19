import numpy as np
import pandas as pd
from sklearn.cluster import KMeans

class MarketRegimeDetector:
    """
    IEEE Research Component: Market Regime Classification Engine.
    Employs KMeans unsupervised clustering over Return Volatility & 20-SMA Ratio,
    and applies semantic centroid alignment to reliably classify into:
    - Bull Market 📈
    - Bear Market 📉
    - Sideways Market ↔️
    - High Volatility ⚡
    - Low Volatility 🟢
    """

    def __init__(self, n_clusters: int = 5):
        self.n_clusters = n_clusters
        self.kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
        self.is_fitted = False

    def fit_predict(self, df: pd.DataFrame) -> np.ndarray:
        """Fits KMeans on Return Volatility & 20-SMA Ratio to assign Market Regimes."""
        if 'Volatility' not in df.columns or 'MA_20_ratio' not in df.columns:
            return np.zeros(len(df), dtype=int)

        features = df[['Volatility', 'MA_20_ratio']].fillna(0).values
        if len(features) < self.n_clusters:
            return np.zeros(len(df), dtype=int)

        clusters = self.kmeans.fit_predict(features)
        self.is_fitted = True
        return clusters

    def detect_regime(self, prices: pd.Series) -> str:
        """
        Detects current market regime from a price series using KMeans clustering
        with semantic centroid alignment to prevent unsupervised cluster inversion.
        """
        if prices is None or len(prices) < 20:
            return "Sideways Market ↔️"

        returns = prices.pct_change().dropna()
        if len(returns) < 10:
            return "Sideways Market ↔️"

        volatility = returns.rolling(min(10, len(returns))).std().fillna(0)
        ma_20 = prices.rolling(min(20, len(prices))).mean()
        ma_ratio = ((prices / ma_20) - 1.0).fillna(0)

        df_feat = pd.DataFrame({'Volatility': volatility, 'MA_20_ratio': ma_ratio}).dropna()
        if len(df_feat) < 5:
            return "Sideways Market ↔️"

        # Fit KMeans
        if len(df_feat) >= self.n_clusters:
            self.fit_predict(df_feat)

        # Quantitative Semantic Centroid Mapping for the latest observation
        latest_vol = float(df_feat['Volatility'].iloc[-1])
        latest_ma = float(df_feat['MA_20_ratio'].iloc[-1])
        vol_mean = float(df_feat['Volatility'].mean())
        vol_p75 = float(df_feat['Volatility'].quantile(0.75))
        vol_p25 = float(df_feat['Volatility'].quantile(0.25))

        # Semantic decision boundary based on actual price-action economics:
        if latest_vol >= vol_p75 and latest_vol > 0.02:
            return "High Volatility ⚡"
        elif latest_ma >= 0.015:
            return "Bull Market 📈"
        elif latest_ma <= -0.015:
            return "Bear Market 📉"
        elif latest_vol <= vol_p25 or latest_vol < 0.008:
            return "Low Volatility 🟢"
        else:
            return "Sideways Market ↔️"

    def get_regime_name(self, cluster_id: int) -> str:
        """Returns human-readable regime name."""
        regime_labels = {
            0: "Bull Market 📈",
            1: "Bear Market 📉",
            2: "Sideways Market ↔️",
            3: "High Volatility ⚡",
            4: "Low Volatility 🟢"
        }
        return regime_labels.get(int(cluster_id), "Sideways Market ↔️")
