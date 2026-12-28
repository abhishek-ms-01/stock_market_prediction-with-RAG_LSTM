"""Causal features shared by live inference and historical replay."""
import numpy as np

FEATURES = [
    'RSI', 'MACD', 'Return', 'MA_20_ratio', 'Close_Open',
    'High_Low', 'Volume_ratio', 'Momentum_Factor',
    'Sentiment', 'Event',
    'RAG_Sentiment', 'RAG_Relevance', 'RAG_Event_Importance',
    'RAG_Market_Impact', 'RAG_Risk_Score', 'RAG_Confidence'
]

def calculate_rsi(series, period=14):
    delta = series.diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
    rs = gain / (loss + 1e-10)
    return 100 - (100 / (1 + rs))

def calculate_macd(series, fast=12, slow=26):
    exp1 = series.ewm(span=fast, adjust=False).mean()
    exp2 = series.ewm(span=slow, adjust=False).mean()
    return exp1 - exp2

def calculate_sma(series, window=20):
    return series.rolling(window=window).mean()

def intraday_features(bars, scaled_sent=0.5):
    df_intra = bars.copy()
    ci = df_intra['Close'].astype(float)
    oi = df_intra['Open'].astype(float)
    hi = df_intra['High'].astype(float)
    li = df_intra['Low'].astype(float)
    vi = df_intra['Volume'].astype(float)

    df_intra['RSI'] = calculate_rsi(ci)
    df_intra['MACD'] = calculate_macd(ci)
    df_intra['MA_20'] = calculate_sma(ci, window=20)
    df_intra['Return'] = ci.pct_change()
    df_intra['MA_20_ratio'] = ci / df_intra['MA_20'] - 1
    df_intra['Close_Open'] = ci / oi - 1
    df_intra['High_Low'] = hi / li - 1
    df_intra['Volume_ratio'] = vi / vi.rolling(10).mean() - 1
    df_intra['Volatility'] = df_intra['Return'].rolling(10).std()
    df_intra['Momentum_Factor'] = df_intra['Return'].apply(lambda x: 1.0 if x > 0 else 0.0)
    df_intra['Sentiment'] = scaled_sent
    df_intra['RAG_Sentiment'] = scaled_sent
    df_intra['Event'] = 1.0 if abs(scaled_sent - 0.5) > 0.15 else 0.0
    for col in ['RAG_Relevance', 'RAG_Event_Importance', 'RAG_Market_Impact', 'RAG_Risk_Score', 'RAG_Confidence']:
        if col not in df_intra.columns:
            df_intra[col] = 0.5
    df_intra.dropna(inplace=True)
    return df_intra


def intraday_move(score, volatility, minutes):
    return (score - 0.5) * 2.0 * volatility * np.sqrt(minutes / 15.0)
