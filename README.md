<div align="center">
  <img src="https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=2070&auto=format&fit=crop" alt="AlphaTrade Banner" width="100%" />

  <br />
  <br />

  # 📈 AlphaTrade: Predictive Intelligence v2.0
  **EVENT-DRIVEN STOCK MARKET PREDICTION SYSTEM USING RAG-LSTM**
  
  <p align="center">
    <a href="#problem-statement">Problem</a> •
    <a href="#why-AlphaTrade">Why AlphaTrade?</a> •
    <a href="#technologies">Tech Stack</a> •
    <a href="#system-architecture">Architecture</a> •
    <a href="#getting-started">Installation</a>
  </p>
</div>

---

## 🛑 Problem Statement
In today's highly volatile financial markets, retail investors are at a massive disadvantage. Institutional trading firms utilize complex, event-driven algorithms that can instantly digest global news and adjust quantitative models. Retail investors, on the other hand, are forced to rely on lagging technical indicators (like moving averages) that only tell you what *has* happened, not what *will* happen based on real-time semantic catalysts. 

## ⚖️ Existing Solutions vs. AlphaTrade
**Existing Solutions:**
* Rely purely on historical price data (ARIMA, basic LSTMs).
* Ignore qualitative data like breaking news, earnings reports, and central bank announcements.
* Offer cluttered, non-intuitive User Interfaces.

**What's Different in AlphaTrade:**
AlphaTrade bridges the gap by introducing a **Time-Aware Hybrid Architecture**. We don't just look at the price; we read the news. By combining **RAG (Retrieval-Augmented Generation)** with **LSTM Neural Networks**, the system contextualizes time-series price action with real-world semantic data, mimicking how a human analyst evaluates a stock.

## 💎 Why it is Better
1. **Institutional-Grade Interface:** A bespoke, dark-mode Next.js 14 dashboard engineered with true glassmorphism, cinematic ambient lighting, and lightweight-charts for ultra-smooth rendering.
2. **Semantic Intelligence (RAG):** Uses FAISS vector databases and NLP to retrieve and score the most impactful financial news relevant to the current timeframe.
3. **Deep Learning Forecasting:** A highly tuned Long Short-Term Memory (LSTM) network processes the RAG sentiment alongside quantitative technicals to predict short-term trajectories.
4. **Interactive AI Assistant:** A built-in chatbot that can explain exactly *why* the model made a specific prediction based on the retrieved documents.

---

## 📸 Platform Screenshots

> **Note:** Screenshots are located in the `assets/` directory.

| Landing Page | Main Dashboard (Overview) |
| :---: | :---: |
| <img src="./assets/landing.png" width="400" /> | <img src="./assets/dashboard.png" width="400" /> |
| *Cinematic entry point.* | *Live lightweight-charts and KPIs.* |

| Technical Indicators | AI Chat Assistant |
| :---: | :---: |
| <img src="./assets/indicators.png" width="400" /> | <img src="./assets/chat.png" width="400" /> |
| *RSI, MACD, and Bollinger Bands.* | *RAG-powered conversational interface.* |

---

## 🛠️ Technologies Used

### Frontend (User Interface)
* **Framework:** Next.js 14 (App Router)
* **Styling:** TailwindCSS, Framer Motion
* **Charting:** Lightweight Charts (TradingView)
* **State Management:** Zustand
* **Typography:** Outfit & JetBrains Mono

### Backend (AI & Prediction Engine)
* **API:** FastAPI (Python)
* **Deep Learning:** PyTorch (LSTM models)
* **NLP & Vector DB:** FAISS, NLTK/VADER (Sentiment Analysis)
* **Data Ingestion:** yfinance (Real-time NSE Data)

---

## 🧠 System Architecture

```mermaid
graph TD
    %% Frontend
    subgraph UI [Frontend - Next.js 14]
        D[Dashboard]
        C[AI Chat Assistant]
        P[Chart Panel]
    end

    %% Backend API
    subgraph API [FastAPI Backend]
        R[Router]
        W[WebSocket Stream]
    end

    %% Core Engine
    subgraph Core [AI Prediction Engine]
        LSTM[LSTM Neural Network]
        RAG[FAISS Vector DB]
        NLP[VADER Sentiment]
        Data[(yfinance Data)]
    end

    %% Flow
    D -->|Request Prediction| R
    P -->|Fetch Live Tickers| R
    C -->|Query Reason| R

    R --> Data
    Data --> LSTM
    Data --> NLP
    NLP --> RAG
    RAG --> LSTM

    LSTM -->|Inference Result| R
    R -->|JSON Response| D
```

---

## 📂 File Structure

```text
stock_market_prediction/
├── backend/                  # FastAPI & AI Engine
│   ├── api/                  # REST endpoints
│   ├── models/               # PyTorch LSTM definitions
│   ├── rag/                  # Vector embeddings & FAISS logic
│   ├── data_ingestion/       # Live market data fetchers
│   └── main.py               # Uvicorn entry point
├── frontend/                 # Next.js 14 Dashboard
│   ├── src/
│   │   ├── app/              # App Router (pages)
│   │   ├── components/       # Reusable UI (Charts, Cards)
│   │   └── store/            # Zustand global state
│   ├── tailwind.config.ts    # Design tokens
│   └── package.json          # Node dependencies
├── docker-compose.yml        # Production deployment config
└── README.md                 # Project documentation
```

---

## 🚀 Getting Started

### 1. Start the Backend
```bash
# Navigate to project root
cd stock_market_prediction

# Activate Virtual Environment (Windows)
.\venv\Scripts\activate

# Install dependencies (if not already installed)
pip install -r backend/requirements.txt

# Launch FastAPI Server
cd backend
python -m uvicorn main:app --reload --port 8000
```

### 2. Start the Frontend
Open a new terminal window:
```bash
cd frontend

# Install dependencies
npm install

# Run the development server
npm run dev
```

The application will be running at `http://localhost:3000`.

---
<div align="center">
  <i>Engineered for the future of decentralized and AI-driven quantitative finance.</i>
</div>

## Automated NSE and BSE prediction history

[History](https://stock-market-prediction-with-rag-ls.vercel.app/dashboard/history) reads the public forecast-data branch via a Next.js route. The dashboard and collection work independently of the local machine and Render uptime. The route reads one month at a time. Filter by month, exchange-qualified ticker or horizon. A cloud update timestamp indicates the latest checkpoint. GitHub caching can delay new results by several minutes.

### Cloud schedule

The Market forecasts GitHub Actions workflow uses redundant starts to tolerate late scheduling. A single writer chooses its remaining window from the actual Asia/Kolkata clock. Two sequential jobs hand over near 11:17 IST and stop at 15:30. Before 09:15 workers wait without issuing forecasts. Weekends and XNSE closures are skipped. Regular storage checkpoints on the forecast-data branch include worker state and the latest forecast origin. A green workflow alone does not establish data coverage.

Use the auto dispatch to collect the current session. Verify reads completed candles and publishes a diagnostic status without adding predictions. GitHub scheduling remains best effort. Inspect the History worker link if updates are overdue. A worker with more than ten minutes of collection time fails if it issues no forecasts. Yahoo supplies the primary five-minute data, with Upstox as a fallback for unavailable or late bars. This system records predictions only and never submits orders.

The default sample includes three NSE and three BSE listings from six different terminal companies. A date-seeded draw keeps it stable across restarts. A missing or stale feed is skipped. Each five-minute close from 09:20 uses the intraday LSTM and sentiment logic. The 5, 15, 30 and 60 minute predictions share one model score with volatility scaled by the square root of time. Manual terminal requests do not enter this history.

- Horizons start at the reference candle close. Issue time records when inference finished. Forecasts more than 90 seconds late or targeting beyond 15:30 are skipped.
- A 10:05 target uses the 10:00–10:05 candle close. Pending closes are checked during the next session even when the watchlist changes. Missing prices outside the five-trading-day feed window can remain pending. Historical predictions are never backfilled.
- Direction compares the signs of predicted and actual changes from the starting price at full precision. Flat is a separate outcome. Mean absolute percentage error averages absolute price differences divided by actual price, multiplied by 100. Both exclude pending rows.

### Development

Run backend tests from backend with `venv/bin/python -m unittest discover -s tests -v`. The optional local FastAPI worker stores a separate SQLite history at `/api/history`. It is disabled by default on Render. Set TRACK_ENABLED=0 to disable local collection. TRACK_SYMBOLS can override the random selection with comma-separated .NS and .BO listings. TRACK_CLOSURES adds closure dates in YYYY-MM-DD format. Keep the holidays dependency updated. Special sessions are excluded. Never commit backend/.env or API keys.
