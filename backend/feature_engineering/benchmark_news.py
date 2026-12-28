"""Cache dated headline scores for the 2023 RELIANCE.NS daily benchmark."""
import sys
from pathlib import Path
from datetime import date, timedelta

import pandas as pd
from sklearn.feature_extraction.text import HashingVectorizer

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from prediction.archive import EVENT, analyzer, headlines

CACHE = ROOT / "data/reliance_headline_scores.csv"
QUERY = "Reliance Industries stock market earnings results dividend order acquisition merger revenue profit loss"


def collect():
    items = set()
    for month in range(1, 13):
        start = date(2023, month, 1)
        end = (start + timedelta(days=32)).replace(day=1)
        batch = list(headlines("Reliance Industries", start, end))
        print(start, len(batch), flush=True)
        items.update(batch)
    # Stateless cosine similarity avoids fitting a vocabulary on later headlines.
    vectorizer = HashingVectorizer(alternate_sign=False, norm="l2")
    query = vectorizer.transform([QUERY])
    rows = []
    for day, title in sorted(items):
        relevance = float((vectorizer.transform([title]) @ query.T).toarray()[0, 0])
        rows.append(dict(published=day, sentiment=analyzer.polarity_scores(title)["compound"],
                         event=int(bool(EVENT.search(title))), relevance=round(relevance, 6)))
    if not rows:
        raise ValueError("No archived headlines")
    pd.DataFrame(rows).to_csv(CACHE, index=False)


if __name__ == "__main__":
    collect()
