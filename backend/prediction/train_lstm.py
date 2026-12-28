"""Keep the historical command on the same chronological training pipeline."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from prediction.evaluate_models import evaluate_all_models


def train_hybrid_rag_lstm():
    return evaluate_all_models()['results'][-1]


if __name__ == '__main__':
    train_hybrid_rag_lstm()
