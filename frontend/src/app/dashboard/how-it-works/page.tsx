"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Play,
  Pause,
  RotateCcw,
  Database,
  Newspaper,
  Layers,
  Brain,
  ShieldCheck,
  Sparkles,
  Lightbulb,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Code2,
  Workflow,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/store/appStore";
import { Stage3DVisualizer } from "@/components/how-it-works/Stage3DVisualizer";

interface BeginnerStep {
  id: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  icon: any;
  plainSummary: string;
  analogy: string;
  inputLabel: string;
  outputLabel: string;
  techDetails: {
    module: string;
    tensorOrFormula: string;
    notes: string;
  };
}

const steps: BeginnerStep[] = [
  {
    id: 1,
    shortTitle: "Gather Clues",
    title: "1. Gathering Live Prices & Breaking News",
    subtitle: "Collecting everything happening right now",
    icon: Database,
    plainSummary:
      "The moment you click Predict, AlphaTrade fetches the latest stock prices and today's breaking news headlines at the same time.",
    analogy:
      "Think of it like checking both the live traffic map AND breaking weather alerts before starting a road trip.",
    inputLabel: "Your Stock Choice",
    outputLabel: "Live Prices + Fresh News",
    techDetails: {
      module: "Multi-Modal Ingestion (~120ms)",
      tensorOrFormula: "120 OHLCV Candles + Real-Time RSS / Yahoo / Finnhub Feeds",
      notes: "Deduplicates repeated news headlines using Jaccard similarity (0.85 threshold).",
    },
  },
  {
    id: 2,
    shortTitle: "Read News Mood",
    title: "2. Reading the Market Mood",
    subtitle: "Separating fresh good/bad news from old rumors",
    icon: Newspaper,
    plainSummary:
      "Our AI reads every headline to see if it is positive, neutral, or negative. Brand-new news gets high importance, while old news fades away.",
    analogy:
      "A big earnings announcement 1 hour ago matters a lot. A rumor from 2 days ago is old news, so the AI ignores it.",
    inputLabel: "Raw News Headlines",
    outputLabel: "Time-Weighted Mood Score",
    techDetails: {
      module: "VADER Financial NLP + FAISS RAG (~85ms)",
      tensorOrFormula: "w_time = e^(-0.10 × Δt_hours) · 384-dim Vector Index",
      notes: "Applies credibility weights (Reuters/Bloomberg 0.95) and strict date filtering.",
    },
  },
  {
    id: 3,
    shortTitle: "5-Day Patterns",
    title: "3. Building a 5-Day Pattern Memory",
    subtitle: "Turning messy numbers into clean signals",
    icon: Layers,
    plainSummary:
      "Instead of looking at raw rupee prices, the system compares the last 5 days of speed, trading volume, and news mood side-by-side.",
    analogy:
      "Rather than asking 'Is 20°C hot?', it asks 'Is today warmer or colder than the last 5 days?' That works for any stock price.",
    inputLabel: "Prices + Mood Scores",
    outputLabel: "5-Day Pattern Stack",
    techDetails: {
      module: "Stationary Feature Engineering (~40ms)",
      tensorOrFormula: "Tensor Shape: [Batch=1, Lookback=5 Days, Features=9]",
      notes: "Includes RSI(14), MACD, Log Return, SMA-20 Ratio, Volume Ratio, Volatility & Sentiment.",
    },
  },
  {
    id: 4,
    shortTitle: "AI Brain",
    title: "4. The AI Brain Makes Its Call",
    subtitle: "Spotting upward or downward momentum",
    icon: Brain,
    plainSummary:
      "The 5-day pattern stack enters our LSTM neural network—an AI built specifically to remember sequences—and predicts whether the price will go UP or DOWN.",
    analogy:
      "Like an experienced trader who watches how the past 5 days unfolded and spots when momentum is about to turn.",
    inputLabel: "5-Day Pattern Stack",
    outputLabel: "UP / DOWN Probability",
    techDetails: {
      module: "64-Unit LSTM + Binary Focal Loss (~95ms)",
      tensorOrFormula: "[1, 5, 9] → LSTM(64) → Dropout(0.2) → Dense(32) → Sigmoid",
      notes: "Trained with Focal Loss (γ=2.0, α=0.25) so it catches real trend reversals.",
    },
  },
  {
    id: 5,
    shortTitle: "Safety & Answer",
    title: "5. Target Price & Risk Safety Check",
    subtitle: "Giving you a clear, protected recommendation",
    icon: ShieldCheck,
    plainSummary:
      "Finally, AlphaTrade calculates a realistic target price based on how volatile the stock is, checks downside risk, and gives a clear BUY, HOLD, or SELL signal.",
    analogy:
      "Not just saying 'it might go up', but also telling you how far it could move and how risky the trade is.",
    inputLabel: "AI Probability Score",
    outputLabel: "Target Price + BUY/HOLD/SELL",
    techDetails: {
      module: "Quant Pricing & Risk Shield (~55ms)",
      tensorOrFormula: "VaR_95% = 1.645 × σ_daily | Sharpe = (R_ann - 6.5%) / σ_ann",
      notes: "Adjusts automatically for NSE/NYSE market hours and off-market sessions.",
    },
  },
];

export default function HowItWorksPage() {
  const { ticker, stockName } = useAppStore();
  const [activeStep, setActiveStep] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showTech, setShowTech] = useState<boolean>(false);

  const stockLabel = stockName || ticker || "RELIANCE.NS";

  // Auto-play tour effect
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setActiveStep((prev) => {
        if (prev >= steps.length) {
          setIsPlaying(false);
          return steps.length;
        }
        return prev + 1;
      });
    }, 3200);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const handleTogglePlay = () => {
    if (!isPlaying && activeStep === steps.length) {
      setActiveStep(1);
    }
    setIsPlaying((prev) => !prev);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setActiveStep(1);
  };

  const currentStep = steps.find((s) => s.id === activeStep) || steps[0];
  const progressPercent = ((activeStep - 1) / (steps.length - 1)) * 100;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-14 animate-in fade-in duration-300">
      {/* 1. Clean Header + Tour Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/70 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/25 text-primary text-xs font-medium mb-2">
            <Workflow className="w-3.5 h-3.5" />
            <span>Interactive Visual Guide · {stockLabel}</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground tracking-tight">
            How AlphaTrade Predicts a Stock
          </h1>
          <p className="text-sm text-secondary mt-1">
            Follow the 5 simple steps that run whenever you click{" "}
            <span className="text-foreground font-medium">Run Prediction</span>.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleTogglePlay}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-blue-500 hover:opacity-95 text-black font-semibold text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(0,242,254,0.3)] active:scale-95 transition-all cursor-pointer"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-current" />
                <span>Pause Tour</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>{activeStep === steps.length ? "Replay Tour" : "Watch Auto-Tour"}</span>
              </>
            )}
          </button>

          <button
            onClick={handleReset}
            title="Reset to Step 1"
            className="p-2.5 rounded-xl bg-surface-raised border border-border text-secondary hover:text-foreground hover:border-primary/40 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Organized 5-Step Progress Timeline */}
      <div className="relative pt-1">
        {/* Background track & animated fill (Desktop) */}
        <div className="hidden md:block absolute top-6 left-10 right-10 h-0.5 bg-border/70 z-0">
          <motion.div
            className="h-full bg-gradient-to-r from-primary to-emerald-400 shadow-[0_0_10px_rgba(0,242,254,0.6)]"
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.45, ease: "easeInOut" }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 relative z-10">
          {steps.map((s) => {
            const Icon = s.icon;
            const isActive = s.id === activeStep;
            const isDone = s.id < activeStep;

            return (
              <button
                key={s.id}
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStep(s.id);
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                  isActive
                    ? "bg-surface border-primary shadow-[0_0_20px_rgba(0,242,254,0.18)] ring-1 ring-primary/40"
                    : isDone
                    ? "bg-surface/90 border-emerald-500/30 text-foreground hover:border-primary/40"
                    : "bg-surface/50 border-border/60 text-secondary hover:text-foreground hover:bg-surface/80"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                    isActive
                      ? "bg-primary text-black border-primary"
                      : isDone
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : "bg-surface-raised text-secondary border-border"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono text-secondary">Step {s.id}</div>
                  <div className="text-xs font-semibold text-foreground truncate">
                    {s.shortTitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Main Interactive 3D Stage + Plain-English Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: 3D Animated Visualizer (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col">
          <Stage3DVisualizer step={activeStep} stockLabel={stockLabel} />
        </div>

        {/* Right: Beginner Explanation Card (5 Cols) */}
        <div className="lg:col-span-5 glass-card p-6 flex flex-col justify-between space-y-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="space-y-4"
            >
              <div>
                <div className="text-xs font-mono text-primary font-semibold uppercase tracking-wider">
                  Step {currentStep.id} of {steps.length}
                </div>
                <h2 className="text-xl font-bold text-foreground mt-1">
                  {currentStep.title}
                </h2>
                <p className="text-xs text-secondary mt-0.5">{currentStep.subtitle}</p>
              </div>

              {/* Plain-English Summary */}
              <p className="text-sm text-foreground/90 leading-relaxed">
                {currentStep.plainSummary}
              </p>

              {/* Simple Analogy Box */}
              <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 flex items-start gap-2.5">
                <Lightbulb className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-primary mb-0.5">
                    Simple Analogy
                  </div>
                  <p className="text-xs text-foreground/85 leading-relaxed">
                    {currentStep.analogy}
                  </p>
                </div>
              </div>

              {/* Input -> Output Visual Pills */}
              <div className="flex items-center gap-2 pt-1">
                <div className="flex-1 p-2.5 rounded-lg bg-surface-raised/60 border border-border/70">
                  <div className="text-[10px] text-secondary uppercase font-mono">Goes In</div>
                  <div className="text-xs font-medium text-foreground mt-0.5 truncate">
                    {currentStep.inputLabel}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-primary shrink-0" />
                <div className="flex-1 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
                  <div className="text-[10px] text-emerald-300 uppercase font-mono">Comes Out</div>
                  <div className="text-xs font-medium text-emerald-400 mt-0.5 truncate">
                    {currentStep.outputLabel}
                  </div>
                </div>
              </div>

              {/* Optional Collapsible Technical Details (For Curious/Advanced Users) */}
              <div className="border-t border-border/60 pt-3">
                <button
                  onClick={() => setShowTech((prev) => !prev)}
                  className="w-full flex items-center justify-between text-xs text-secondary hover:text-foreground transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-mono">
                    <Code2 className="w-3.5 h-3.5 text-primary" />
                    Technical & Math Details (Optional)
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${showTech ? "rotate-180" : ""}`}
                  />
                </button>

                {showTech && (
                  <div className="mt-3 p-3 rounded-lg bg-black/40 border border-border/70 space-y-1.5 text-xs font-mono">
                    <div className="text-primary font-semibold">
                      {currentStep.techDetails.module}
                    </div>
                    <div className="text-emerald-400 break-words">
                      {currentStep.techDetails.tensorOrFormula}
                    </div>
                    <div className="text-secondary text-[11px] font-sans">
                      {currentStep.techDetails.notes}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Step Navigation Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-border/70">
            <button
              onClick={() => {
                setIsPlaying(false);
                setActiveStep((p) => Math.max(1, p - 1));
              }}
              disabled={activeStep === 1}
              className="px-3 py-1.5 rounded-lg border border-border text-xs text-secondary hover:text-foreground hover:bg-surface-raised disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Previous
            </button>

            <Link
              href="/dashboard"
              className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" /> Try Live Terminal
            </Link>

            <button
              onClick={() => {
                setIsPlaying(false);
                setActiveStep((p) => Math.min(steps.length, p + 1));
              }}
              disabled={activeStep === steps.length}
              className="px-3 py-1.5 rounded-lg bg-primary/15 border border-primary/40 text-xs font-medium text-primary hover:bg-primary/25 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
