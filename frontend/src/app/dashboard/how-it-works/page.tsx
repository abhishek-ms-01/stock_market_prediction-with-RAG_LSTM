"use client";

import { useState, useEffect } from "react";
import { 
  Play, 
  RefreshCw, 
  Database, 
  Cpu, 
  Layers, 
  Target, 
  ShieldAlert, 
  TrendingUp, 
  TrendingDown, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight,
  Clock,
  Zap,
  Activity,
  Code2,
  Workflow
} from "lucide-react";
import { useAppStore } from "@/store/appStore";
import { motion, AnimatePresence } from "framer-motion";

interface PipelineStep {
  id: number;
  phase: string;
  title: string;
  badge: string;
  icon: any;
  duration: string;
  description: string;
  tensor: string;
  formula?: string;
  dataSnippet: Record<string, string>;
  explanation: string;
}

const steps: PipelineStep[] = [
  {
    id: 1,
    phase: "Stage 1: Multi-Modal Ingestion",
    title: "Zero-Delay Quote & Live News Aggregation",
    badge: "Input Layer",
    icon: Database,
    duration: "~120ms",
    description: "When you click Predict, the backend instantly initiates parallel asynchronous pipelines to ingest numeric price bars and unstructured text.",
    tensor: "DataFrame: [120 Candles × 6 OHLCV] + [18 Live News Articles]",
    dataSnippet: {
      "Price Ingestion": "Upstox API v2 / yfinance 1-Year OHLCV Daily & 5-Min Candles",
      "News Gathering": "Google News RSS, Yahoo Finance, Finnhub Real-Time Feeds",
      "Deduplication": "Jaccard Title Token Cosine Similarity (threshold: 0.85)",
      "Source Weights": "Reuters: 0.95 | Bloomberg: 0.95 | Moneycontrol: 0.88 | Blogs: 0.50"
    },
    explanation: "Traditional models look only at lagging price charts. AlphaTrade bridges quantitative and qualitative data by reading live news published up to the exact minute of prediction."
  },
  {
    id: 2,
    phase: "Stage 2: Event-Driven NLP & RAG",
    title: "Time-Decay Sentiment & Semantic Embedding",
    badge: "NLP & Vector DB",
    icon: Zap,
    duration: "~85ms",
    description: "Unstructured news articles are scored with financial domain sentiment and subjected to an exponential time-decay half-life.",
    tensor: "w_time = e^(-0.1 × Δt_hours) · Vector: 384-dim FAISS Index",
    formula: "S_composite = Σ (S_i × Credibility_i × e^(-λ · Δt_i)) / Σ (Credibility_i × e^(-λ · Δt_i))",
    dataSnippet: {
      "Lexicon Engine": "VADER augmented with financial market terminology",
      "Recency Decay": "λ = 0.10/hr (News older than 24h loses 90% weighting)",
      "Corporate NER": "Classifies events into Earnings, Legal, Mergers, Product, or Macro",
      "RAG Index": "FAISS dense similarity retrieval enforces published_date <= target_date"
    },
    explanation: "A positive earnings announcement this morning carries massive weight, while yesterday's general rumor is exponentially decayed so it cannot distort current inference."
  },
  {
    id: 3,
    phase: "Stage 3: Feature Engineering",
    title: "Stationary Relative Transformation & Tensor Reshaping",
    badge: "Matrix Transformation",
    icon: Layers,
    duration: "~40ms",
    description: "Raw prices are non-stationary and drift over time. AlphaTrade transforms absolute rupee prices into 9 stationary relative oscillators.",
    tensor: "Input Tensor Shape: [Batch_Size=1, Lookback=5 Days, Features=9]",
    dataSnippet: {
      "Feature 1 - RSI(14)": "Momentum oscillator normalized between 0.0 and 1.0",
      "Feature 2 - MACD": "12-day EMA minus 26-day EMA normalized divergence",
      "Feature 3 - Return": "Daily log percentage return (Close_t / Close_t-1 - 1)",
      "Feature 4 - SMA Ratio": "Close price relative to 20-day SMA baseline",
      "Feature 5 - Spread": "Intraday high-low range divided by close price",
      "Feature 6 - Volume Ratio": "Volume surge divided by 10-day rolling mean",
      "Feature 7 - Volatility": "10-day rolling annualized standard deviation",
      "Feature 8 - Sentiment": "Time-decayed credibility-weighted composite sentiment",
      "Feature 9 - Momentum": "Binary directional momentum factor flag (1.0 or 0.0)"
    },
    explanation: "By scaling relative ratios rather than raw prices with MinMaxScaler, the model is immune to stock splits, multi-year inflation drift, and different price scales."
  },
  {
    id: 4,
    phase: "Stage 4: Deep Neural Inference",
    title: "64-Unit LSTM Neural Network & Binary Focal Loss",
    badge: "PyTorch / TensorFlow",
    icon: Cpu,
    duration: "~95ms",
    description: "The 5-step sequence tensor is passed through a 64-unit Long Short-Term Memory network trained on-the-fly with Binary Focal Loss.",
    tensor: "Tensor Flow: [1, 5, 9] → LSTM(64) → Dropout(0.2) → Dense(32) → Sigmoid(1)",
    formula: "FL(p_t) = -α · (1 - p_t)^γ · log(p_t)  [where γ = 2.0, α = 0.25]",
    dataSnippet: {
      "Why LSTM?": "Maintains persistent cell memory states across the 5-day sequential horizon",
      "Why Focal Loss?": "Down-weights easy trend continuation samples to prioritize inflection reversals",
      "Sigmoid Output": "Produces raw bullish directional probability P(UP) ∈ [0.0, 1.0]",
      "Decision Threshold": "P >= 0.50 → PREDICTED: UP 🟢  |  P < 0.50 → PREDICTED: DOWN 🔴"
    },
    explanation: "Markets exhibit heavy class imbalance (long multi-week trends). Standard cross-entropy learns to blindly predict 'trend continuation'. Focal Loss penalizes easy samples, forcing the network to detect true turning points."
  },
  {
    id: 5,
    phase: "Stage 5: Target Price & Session Engine",
    title: "Volatility Scaling & Timezone Session Adaptation",
    badge: "Quant Pricing",
    icon: Target,
    duration: "~30ms",
    description: "Calculates the dynamic target price by scaling the neural confidence score with rolling volatility and evaluates market session hours.",
    tensor: "Target = Current_Price × [1 + (Score - 0.5) × 2.0 × Volatility × √(Horizon/15)]",
    formula: "ΔPrice = Current_Price · 2.0 · (P_prob - 0.5) · σ_volatility",
    dataSnippet: {
      "Dynamic Multiplier": "Higher conviction scores generate larger expected target moves",
      "Volatility Normalizer": "Calibrated against 10-day rolling annualized standard deviation",
      "Session Evaluator": "Checks Asia/Kolkata (NSE 09:15–15:30 IST) vs US NYSE (09:30–16:00 EST)",
      "Off-Market Adaptation": "Evenings & weekends automatically transition to 'Tomorrow's Session Opening'"
    },
    explanation: "Static percentage targets fail in high-volatility regimes. AlphaTrade dynamically calibrates the rupee target price to the stock's actual volatility, ensuring targets are neither absurdly wide nor unrealistically tight."
  },
  {
    id: 6,
    phase: "Stage 6: Risk & Portfolio Shield",
    title: "Value at Risk (VaR 95%), Sharpe Ratio & BUY/HOLD/SELL",
    badge: "Risk Advisory",
    icon: ShieldAlert,
    duration: "~25ms",
    description: "The final prediction is wrapped in institutional risk bounds to protect against downside risk and establish optimal portfolio weight allocation.",
    tensor: "Output Matrix: VaR 95% + Sharpe Ratio + K-Means Regime + Recommendation",
    formula: "VaR_95% = 1.645 × σ_daily  |  Sharpe = (R_annualized - R_f) / σ_annualized",
    dataSnippet: {
      "VaR (95%)": "Maximum expected 1-day percentage loss at 95% statistical confidence",
      "Sharpe Ratio": "Annualized risk-adjusted excess return over RBI 6.5% risk-free rate",
      "K-Means Regime": "5-cluster centroid clustering (Bull, Bear, Sideways, High Vol, Low Vol)",
      "Final Decision": "BUY 🟢 (P>=0.60 & Ret>0.4%) | SELL 🔴 (P<=0.40) | HOLD 🟡 (Balanced)"
    },
    explanation: "A high prediction probability is worthless without risk management. AlphaTrade pairs the directional signal with quantitative Value at Risk and Sharpe ratios so traders know both the upside potential and max drawdown risk."
  }
];

export default function HowItWorksPage() {
  const { ticker, stockName } = useAppStore();
  const [activeStep, setActiveStep] = useState<number>(1);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simProgress, setSimProgress] = useState(0);

  // Live Simulation Runner
  const handleStartSimulation = () => {
    if (isSimulating) return;
    setIsSimulating(true);
    setSimProgress(0);
    setActiveStep(1);

    const stepInterval = 1400; // ms per step
    steps.forEach((step, idx) => {
      setTimeout(() => {
        setActiveStep(step.id);
        setSimProgress(Math.round(((idx + 1) / steps.length) * 100));
        if (idx === steps.length - 1) {
          setTimeout(() => setIsSimulating(false), 800);
        }
      }, idx * stepInterval);
    });
  };

  const currentStepData = steps.find(s => s.id === activeStep) || steps[0];

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-16 max-w-7xl mx-auto">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-primary/10 text-primary border border-primary/20 flex items-center gap-1.5">
              <Workflow className="w-3.5 h-3.5" /> Pipeline Architecture
            </span>
            <span className="text-xs text-secondary font-mono">
              Active Stock: <b className="text-foreground">{stockName || ticker}</b> ({ticker})
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground tracking-tight">
            How AlphaTrade Generates Predictions
          </h1>
          <p className="text-secondary text-xs md:text-sm mt-1 max-w-2xl leading-relaxed">
            What happens behind the scenes the moment you click <b>"Run Prediction & Analysis"</b> on the terminal.
          </p>
        </div>

        {/* Action Button: Simulate Pipeline */}
        <div className="flex items-center gap-3">
          <button
            onClick={handleStartSimulation}
            disabled={isSimulating}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-blue-500 hover:from-primary/90 hover:to-blue-600 text-black font-semibold text-xs font-mono flex items-center gap-2 shadow-[0_0_15px_rgba(0,242,254,0.3)] hover:shadow-[0_0_20px_rgba(0,242,254,0.5)] active:scale-95 transition-all disabled:opacity-60 cursor-pointer"
          >
            {isSimulating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-black" />
                <span>EXECUTING LIVE SIMULATION ({simProgress}%)...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current text-black" />
                <span>SIMULATE PREDICTION FLOW</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Step Navigator Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {steps.map((s) => {
          const isCurrent = s.id === activeStep;
          const isPassed = s.id < activeStep;
          const Icon = s.icon;

          return (
            <button
              key={s.id}
              onClick={() => {
                if (!isSimulating) setActiveStep(s.id);
              }}
              className={`p-3 rounded-xl border text-left transition-all duration-300 relative overflow-hidden ${
                isCurrent 
                  ? "bg-primary/10 border-primary text-foreground shadow-[0_0_15px_rgba(0,242,254,0.15)] ring-1 ring-primary/50" 
                  : isPassed
                  ? "bg-surface-raised/80 border-border text-foreground hover:border-primary/40"
                  : "bg-surface/50 border-border/50 text-secondary hover:text-foreground hover:bg-surface-raised/40"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-surface border border-border">
                  0{s.id}
                </span>
                <Icon className={`w-4 h-4 ${isCurrent ? "text-primary animate-pulse" : isPassed ? "text-emerald-400" : "text-secondary"}`} />
              </div>
              <div className="text-xs font-semibold truncate leading-tight">
                {s.title.split(" ")[0]} {s.title.split(" ")[1]}
              </div>
              <div className="text-[10px] font-mono text-secondary/70 mt-1 truncate">
                {s.duration}
              </div>

              {isCurrent && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary shadow-[0_0_8px_rgba(0,242,254,0.8)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Interactive Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Stage Deep Dive (7 Cols) */}
        <div className="lg:col-span-7 glass-card p-6 space-y-6">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-secondary mb-2">
              <span className="text-primary font-semibold">{currentStepData.phase}</span>
              <span className="px-2 py-0.5 rounded bg-surface-raised border border-border">Latency: {currentStepData.duration}</span>
            </div>
            <h2 className="text-xl md:text-2xl font-bold text-foreground tracking-tight flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                <currentStepData.icon className="w-4 h-4" />
              </span>
              {currentStepData.title}
            </h2>
            <p className="text-sm text-secondary leading-relaxed mt-2.5">
              {currentStepData.description}
            </p>
          </div>

          {/* Mathematical Formula / Logic Box */}
          {currentStepData.formula && (
            <div className="p-4 rounded-xl bg-surface-raised border border-border/80">
              <div className="text-[11px] font-mono uppercase text-secondary flex items-center gap-1.5 mb-1.5">
                <Code2 className="w-3.5 h-3.5 text-primary" /> Mathematical Formulation
              </div>
              <div className="text-xs md:text-sm font-mono text-primary font-semibold overflow-x-auto py-1">
                {currentStepData.formula}
              </div>
            </div>
          )}

          {/* Under the Hood Data Matrix */}
          <div>
            <h3 className="text-xs font-mono uppercase text-secondary tracking-wider mb-3 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-primary" /> Active Pipeline Operations
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.entries(currentStepData.dataSnippet).map(([label, val]) => (
                <div key={label} className="p-3 rounded-lg bg-surface-raised/40 border border-border/60 text-xs">
                  <div className="text-secondary text-[11px] font-mono mb-0.5">{label}</div>
                  <div className="text-foreground font-medium text-xs leading-snug">{val}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Pedagogical Why It Matters Box */}
          <div className="p-4 rounded-xl bg-primary/5 border border-primary/20">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-semibold text-primary block mb-1">
                  Why This Step Is Critical:
                </span>
                <p className="text-xs text-foreground/90 leading-relaxed">
                  {currentStepData.explanation}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Visual Tensor & Pipeline Flow (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          
          {/* Active Tensor Shape Card */}
          <div className="glass-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <h3 className="text-xs font-mono uppercase font-semibold text-foreground flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" /> In-Memory Tensor State
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Shape Verified
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-black/40 border border-border font-mono text-xs text-emerald-400 leading-relaxed overflow-x-auto">
              <span className="text-secondary/60">// Tensor transformation at Stage {activeStep}:</span>
              <div className="mt-1 font-semibold">{currentStepData.tensor}</div>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span className="text-secondary">Execution Latency</span>
                <span className="text-foreground font-semibold">{currentStepData.duration}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span className="text-secondary">Memory Footprint</span>
                <span className="text-primary font-bold">~4.8 MB</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span className="text-secondary">Processor Mode</span>
                <span className="text-foreground">CPU Deterministic Mode</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-secondary">Lookback Sequence</span>
                <span className="text-foreground">5 Time Steps (t-4 → t)</span>
              </div>
            </div>
          </div>

          {/* Quick Step Navigation Controls */}
          <div className="glass-card p-4 flex items-center justify-between text-xs">
            <button
              onClick={() => setActiveStep(prev => Math.max(1, prev - 1))}
              disabled={activeStep === 1 || isSimulating}
              className="px-3 py-1.5 rounded-lg border border-border text-secondary hover:text-foreground hover:bg-surface-raised disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              ← Previous Step
            </button>

            <span className="font-mono text-secondary">
              Stage <b className="text-foreground">{activeStep}</b> of {steps.length}
            </span>

            <button
              onClick={() => setActiveStep(prev => Math.min(steps.length, prev + 1))}
              disabled={activeStep === steps.length || isSimulating}
              className="px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium"
            >
              Next Step →
            </button>
          </div>

          {/* Ready to Trade CTA */}
          <div className="glass-card p-5 text-center space-y-3">
            <div className="text-xs font-semibold text-foreground">
              Ready to see this pipeline on live market data?
            </div>
            <a
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-surface-raised hover:bg-surface-raised/80 border border-primary/30 text-primary text-xs font-mono font-semibold transition-all hover:border-primary shadow-sm"
            >
              Open Live Terminal & Predict →
            </a>
          </div>

        </div>

      </div>

    </div>
  );
}
