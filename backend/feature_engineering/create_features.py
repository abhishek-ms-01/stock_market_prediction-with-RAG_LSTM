"""Build the original 2023 daily data with causal price and retrieval features."""
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]


def news_at(news, day):
    # RSS dates may have no reliable time. Use only the preceding seven calendar days.
    prior = news.loc[(news.published < day) & (news.published >= day-pd.Timedelta(days=7))]
    if prior.empty:
        return (0., 0, 0., 0., 0., 0., 0., 0., 0)
    docs = prior.nlargest(3, 'relevance')
    weights = docs.relevance.to_numpy() + 1e-6
    sentiment = np.average(docs.sentiment, weights=weights)
    relevance = docs.relevance.max()
    importance = docs.event.mean()
    return (prior.sentiment.mean(), prior.event.max(), sentiment, relevance, importance,
            relevance * abs(sentiment) * importance, max(0., -sentiment),
            docs.relevance.mean(), len(prior))


def engineer(stock, news):
    df = stock.sort_values('Date').reset_index(drop=True).copy()
    if df.Date.duplicated().any() or df.Date.isna().any():
        raise ValueError("Expected unique session dates")
    close = df.Close
    df['Return'] = close.pct_change(fill_method=None)
    df['MA_20_ratio'] = close / df.MA_20 - 1
    df['Close_Open'] = close / df.Open - 1
    df['High_Low'] = df.High / df.Low - 1
    df['Volume_ratio'] = df.Volume / df.Volume.rolling(10).mean() - 1
    df['Volatility'] = df.Return.rolling(10).std()
    df['Momentum_Factor'] = (df.Return > 0).astype(int)
    cols = ['Sentiment', 'Event', 'RAG_Sentiment', 'RAG_Relevance', 'RAG_Event_Importance',
            'RAG_Market_Impact', 'RAG_Risk_Score', 'RAG_Confidence', 'Headline_count']
    df[cols] = [news_at(news, day) for day in df.Date]
    df = df.dropna().reset_index(drop=True)
    # Keep the newest candle for prediction, but never label an unknown close as DOWN.
    df['TargetDate'] = df.Date.shift(-1)
    df['Target'] = (df.Close.shift(-1) > df.Close).astype('Int64').where(df.TargetDate.notna())
    return df


def create_final_dataset():
    stock = pd.read_csv(ROOT/'data/stock_with_indicators.csv').rename(columns={'Unnamed: 0':'Date'})
    stock['Date'] = pd.to_datetime(stock.Date)
    news = pd.read_csv(ROOT/'data/reliance_headline_scores.csv', parse_dates=['published'])
    df = engineer(stock, news)
    df.to_csv(ROOT/'data/final_dataset.csv', index=False)
    return df


if __name__ == '__main__':
    create_final_dataset()
