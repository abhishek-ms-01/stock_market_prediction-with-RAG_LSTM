"use client";

import { useState, useEffect } from "react";
import { 
  ArrowUpRight, 
  ArrowDownRight,
  BarChart3, 
  Activity, 

  SlidersHorizontal,
  Target,
  TrendingUp,
  TrendingDown,
  ShieldAlert,

  RefreshCw,
  Sparkles,

  Play
} from "lucide-react";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { ChartPanel } from "@/components/charts/ChartPanel";
import { useIntraday } from "@/hooks/useIntraday";
import { useStockData } from "@/hooks/useStockData";
import { useAppStore } from "@/store/appStore";

const horizonOptions = [
  { label: "1D Target", value: "1d" },
  { label: "+1H", value: "60m" },
  { label: "+30M", value: "30m" },
  { label: "+15M", value: "15m" },
  { label: "+5M", value: "5m" },
];

export default function DashboardOverview() {
  const { ticker, period } = useAppStore();
  return <Terminal key={ticker} ticker={ticker} period={period} />;
}

function Terminal({ticker,period}:{ticker:string; period:string}) {
  const { data, loading: stockLoading, error: stockError } = useStockData();

  const feed = useIntraday(ticker);
  const [view,setView] = useState({period, minutes:true});
  const intraday = view.period === period && view.minutes;

  const [showSMA, setShowSMA] = useState(true);
  const [showVolume, setShowVolume] = useState(true);
  
  // Forecast State - Manual trigger only (not automatic)
  const [horizon, setHorizon] = useState("1d");
  const [forecast, setForecast] = useState<{
    current_price:number; direction:string; move_pct:number; score:number; target_price:number;
    target_time:string; forecast_target:string; market_status:string;
  } | null>(null);
  const [forecastError, setForecastError] = useState("");
  const [forecastLoading, setForecastLoading] = useState(false);

  // Risk & Regime State
  const [riskData, setRiskData] = useState<{
    regime:string; portfolio:Record<string,string>[];
    risk_metrics:{var_95:number; expected_return_pct:number; sharpe_ratio:number}
  } | null>(null);
  const [riskLoading, setRiskLoading] = useState(false);

  // Reset forecast when stock changes (user must explicitly click predict for each stock)
  useEffect(() => {
    setForecast(null);
  }, [ticker]);

  // Explicit Manual Prediction Trigger
  const handleRunPrediction = async () => {
    setForecastLoading(true);
    setForecastError("");
    setForecast(null);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/forecast?ticker=${encodeURIComponent(ticker)}&horizon=${horizon}`
      );
      if (res.ok) {
        const json = await res.json();
        setForecast(json);
      } else {
        const {detail} = await res.json();
        setForecastError(typeof detail === "string" && detail.length < 140 ? detail : "Forecast unavailable.");
      }
    } catch (err) {
      console.error("Forecast fetch error:", err);
      setForecastError("Forecast unavailable. Please retry.");
    } finally {
      setForecastLoading(false);
    }
  };

  // Fetch Risk & Regime in background for baseline context
  useEffect(() => {
    let mounted = true;
    async function getRisk() {
      setRiskLoading(true);
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/risk?ticker=${encodeURIComponent(ticker)}&period=${period}`
        );
        if (res.ok) {
          const json = await res.json();
          if (mounted) setRiskData(json);
        }
      } catch (err) {
        console.error("Risk fetch error:", err);
      } finally {
        if (mounted) setRiskLoading(false);
      }
    }
    getRisk();
    return () => { mounted = false; };
  }, [ticker, period]);

  if (!stockLoading && !data.length && !feed.bars.length && feed.failed) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-rose-400 gap-3">
        <ShieldAlert className="w-8 h-8 text-rose-400" />
        <p className="font-medium">Error loading market data · {stockError || "No candles available"}</p>
      </div>
    );
  }

  if (!feed.bars.length && !data.length) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs text-secondary font-mono tracking-wider">INITIALIZING TERMINAL...</span>
        </div>
      </div>
    );
  }

  const minutes = intraday && feed.bars.length > 0;
  const chart = minutes ? feed.bars : data;
  const lastMinute = feed.bars[feed.bars.length-1];
  const latest = data[data.length-1] || lastMinute;
  const price = lastMinute && lastMinute.Date.slice(0,10) >= latest.Date.slice(0,10) ? lastMinute : latest;
  const previous = data[data.length-(latest.Date.slice(0,10) === price.Date.slice(0,10) ? 2 : 1)];
  const priceChange = previous ? price.Close - previous.Close : 0;
  const pctChange = previous ? (priceChange / previous.Close) * 100 : 0;
  const closeHistory = (lastMinute ? feed.bars : data).slice(-20).map(d => d.Close);
  const rsiValue = latest.RSI || 50;
  const macdValue = latest.MACD || 0;
  const smaValue = latest.MA_20 || latest.Close;
  const smaSpreadPct = ((latest.Close / smaValue) - 1.0) * 100;

  // Forecast Metrics (only computed if user ran prediction)
  const hold = forecast?.direction === "HOLD";
  const isBullish = forecast?.direction === "UP";
  const scoreVal = forecast?.score ?? 0.5;
  const confidencePct = Math.max(scoreVal, 1 - scoreVal) * 100;
  const convictionMargin = Math.abs((scoreVal - 0.5) * 100);

  // Risk Metrics
  const riskMetrics = riskData?.risk_metrics;
  const regimeName = riskData?.regime || (riskLoading ? "Calculating..." : "Unavailable");
  const portfolioRec = riskData?.portfolio?.[0];

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12">
      
      {/* Top Metric Cards Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Last Price */}
        <MetricCard 
          title={price === lastMinute ? "Last 1m price" : "Daily close"}
          value={`₹${price.Close.toFixed(2)}`}
          icon={priceChange >= 0 ? <ArrowUpRight className="w-4 h-4 text-emerald-400" /> : <ArrowDownRight className="w-4 h-4 text-rose-400" />}
          trend={priceChange >= 0 ? "up" : "down"}
          trendValue={previous ? `${priceChange >= 0 ? '+' : ''}${pctChange.toFixed(2)}%` : undefined}
          sparklineData={closeHistory.length > 1 ? closeHistory : undefined}
        />

        {/* Card 2: AI Predicted Signal */}
        <div className="glass-card p-5 flex flex-col justify-between">
          <div className="flex justify-between items-center text-xs text-secondary font-medium">
            <span>AI Model Signal</span>
            <Target className="w-4 h-4 text-primary" />
          </div>
          <div className="mt-2">
            {forecast ? (
              <>
                <div className={`text-2xl font-bold flex items-center gap-1.5 font-mono ${hold ? "text-amber-300" : isBullish ? "text-emerald-400" : "text-rose-400"}`}>
                  {hold ? null : isBullish ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                  {forecast.direction}
                </div>
                <div className="text-xs text-secondary mt-1 flex items-center justify-between font-mono">
                  <span>Target: <b className="text-foreground">₹{forecast?.target_price?.toFixed(2) || '---'}</b></span>
                  <span className={isBullish ? "text-emerald-400" : "text-rose-400"}>
                    {forecast?.move_pct ? `${(forecast.move_pct * 100).toFixed(2)}%` : ''}
                  </span>
                </div>
              </>
            ) : (
              <div className="py-1">
                <span className="text-sm font-mono text-secondary block font-semibold">Awaiting Prediction</span>
                <span className="text-[11px] text-secondary/60">Select Run Prediction below</span>
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Directional Conviction */}
        <div className="glass-card p-5 flex flex-col justify-between">
          <div className="flex justify-between items-center text-xs text-secondary font-medium">
            <span>Directional Conviction</span>
            {forecast && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold ${hold ? "text-amber-300" : isBullish ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                +{convictionMargin.toFixed(1)}% margin
              </span>
            )}
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-foreground font-mono">
              {forecast ? `${confidencePct.toFixed(1)}%` : "---"}
            </div>
            <div className="h-1.5 w-full bg-surface-raised rounded-full overflow-hidden mt-2">
              <div 
                className={`h-full transition-all duration-700 ${forecast ? (hold ? "bg-amber-300" : isBullish ? "bg-emerald-400" : "bg-rose-500") : "bg-surface-raised"}`}
                style={{ width: forecast ? `${Math.max(5, Math.min(100, confidencePct))}%` : "0%" }}
              />
            </div>
          </div>
        </div>

        {/* Card 4: Market Regime */}
        <div className="glass-card p-5 flex flex-col justify-between">
          <div className="flex justify-between items-center text-xs text-secondary font-medium">
            <span>Market Regime</span>
            <Activity className="w-4 h-4 text-primary" />
          </div>
          <div className="mt-2">
            <div className="text-xl font-bold text-foreground truncate">
              {regimeName}
            </div>
            <div className="text-xs text-secondary mt-1 font-mono flex items-center justify-between">
              <span>VaR 95%: <b className="text-foreground">{riskMetrics?.var_95 ? `${(riskMetrics.var_95 * 100).toFixed(2)}%` : '---'}</b></span>
              <span className="text-primary font-semibold">{portfolioRec?.Signal || '—'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Cockpit Section: Chart + Predictive Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Price Action Chart (8 cols) */}
        <div className="lg:col-span-8 glass-card p-5 flex flex-col gap-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-semibold tracking-wide uppercase text-foreground">
                Price Action & Momentum
              </h2>
            </div>
            
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setShowSMA(!showSMA)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors flex items-center gap-1.5 ${
                  showSMA ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-surface border-border text-secondary'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                SMA 20
              </button>
              <button 
                onClick={() => setShowVolume(!showVolume)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors flex items-center gap-1.5 ${
                  showVolume ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-surface border-border text-secondary'
                }`}
              >
                Volume
              </button>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <div className="inline-flex rounded-lg border border-border bg-background p-1 text-xs font-mono">
              {[true,false].map(mode => <button key={String(mode)} aria-pressed={intraday === mode}
                onClick={() => setView({period, minutes:mode})}
                className={"rounded-md px-3 py-1.5 " + (intraday === mode ? "bg-primary/15 text-primary" : "text-secondary")}>
                {mode ? "1 min" : "Daily · " + period}
              </button>)}
            </div>
            <span className={"text-xs font-mono " + (feed.delayed && intraday ? "text-amber-300" : "text-secondary")}>
              {intraday ? feed.label : "Daily candles · " + (data[data.length-1]?.Date || "Waiting for history")}
            </span>
          </div>
          {intraday && !minutes && data.length > 0 && <p className="text-xs text-secondary">Showing daily history until minute candles are available.</p>}
          {chart.length > 0 ? <ChartPanel key={ticker + (minutes ? "minute" : period)} intraday={minutes}
            data={chart} showSMA={showSMA} showVolume={showVolume} /> :
            <p className="text-secondary p-8">{stockLoading ? "Loading history…" : "Daily history unavailable"}</p>}
        </div>

        {/* AI Predictive Intelligence Panel (4 cols) */}
        <div className="lg:col-span-4 glass-card p-5 flex flex-col justify-between gap-5">
          <div>
            <div className="flex justify-between items-center border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
                  AI Prediction Engine
                </h3>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                LSTM
              </span>
            </div>

            {/* Horizon Selector */}
            <div className="mt-4">
              <span className="text-xs text-secondary font-mono block mb-2">Select Forecast Horizon</span>
              <div className="grid grid-cols-5 gap-1 bg-surface-raised p-1 rounded-lg border border-border">
                {horizonOptions.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => {
                      setHorizon(opt.value);
                    }}
                    className={`py-1 text-[11px] font-mono rounded transition-all text-center ${
                      horizon === opt.value
                        ? 'bg-primary text-black font-semibold'
                        : 'text-secondary hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Manual Run Prediction Action Button */}
            <div className="mt-4">
              <button
                onClick={handleRunPrediction}
                disabled={forecastLoading}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-primary to-blue-500 hover:from-primary/90 hover:to-blue-600 text-black font-semibold text-xs font-mono flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,242,254,0.3)] hover:shadow-[0_0_20px_rgba(0,242,254,0.5)] active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {forecastLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-black" />
                    <span>RUNNING INFERENCE & RAG...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current text-black" />
                    <span>{forecast ? "RE-RUN PREDICTION" : "RUN PREDICTION & ANALYSIS"}</span>
                  </>
                )}
              </button>
            </div>

            {forecastError && <p role="alert" className="text-sm text-amber-300 mt-3">{forecastError}</p>}
            {/* Forecast Output State */}
            {forecast ? (
              <div className="animate-in fade-in duration-300">
                {/* Prediction Direction Hero */}
                <div className={`mt-4 p-4 rounded-xl border flex flex-col items-center justify-center gap-1 ${
                  hold ? "bg-amber-500/10 border-amber-500/20" : isBullish
                    ? 'bg-emerald-500/10 border-emerald-500/20' 
                    : 'bg-rose-500/10 border-rose-500/20'
                }`}>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-secondary">
                    {forecast?.target_time || forecast?.forecast_target || "Target Projection"}
                  </span>
                  <div className={`text-2xl font-black font-mono flex items-center gap-2 ${hold ? "text-amber-300" : isBullish ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {hold ? null : isBullish ? <TrendingUp className="w-6 h-6" /> : <TrendingDown className="w-6 h-6" />}
                    {forecast.direction}
                  </div>
                  {hold && <span className="text-xs text-secondary">Model score below 55%</span>}
                  <div className="text-xs font-mono font-semibold text-foreground mt-1">
                    Target: ₹{forecast?.target_price?.toFixed(2) || '---'} ({forecast?.move_pct ? `${(forecast.move_pct * 100).toFixed(2)}%` : '0.00%'})
                  </div>
                </div>

                {/* Projection Details */}
                <div className="mt-3.5 space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between py-1.5 border-b border-border/40">
                    <span className="text-secondary">Forecast base</span>
                    <span className="text-foreground font-semibold">₹{forecast.current_price?.toFixed(2) ?? "—"}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-border/40">
                    <span className="text-secondary">Projected Move</span>
                    <span className={`font-semibold ${hold ? "text-amber-300" : isBullish ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {forecast?.move_pct ? `${(forecast.move_pct * 100).toFixed(2)}%` : '---'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-border/40">
                    <span className="text-secondary">Direction score</span>
                    <span className="text-primary font-bold">{confidencePct.toFixed(2)}%</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-secondary">Market Session</span>
                    <span className="text-foreground">{forecast?.market_status || "NSE Session"}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 p-5 rounded-xl border border-dashed border-border/80 bg-surface-raised/30 flex flex-col items-center justify-center text-center gap-2">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <Target className="w-5 h-5" />
                </div>
                <div className="text-xs font-semibold text-foreground">Awaiting Trigger</div>
                <p className="text-[11px] text-secondary leading-relaxed max-w-xs">
                  Choose a horizon above and click <b>Run Prediction &amp; Analysis</b> to request a forecast.
                </p>
              </div>
            )}
          </div>

          {/* Assistant Link Pill */}
          <div className="pt-3 border-t border-border/60 flex items-center justify-between text-xs">
            <span className="text-secondary text-[11px]">Need deeper reasoning?</span>
            <a 
              href="/dashboard/ai-chat"
              className="text-primary hover:underline font-medium inline-flex items-center gap-1"
            >
              Ask AI Assistant →
            </a>
          </div>
        </div>

      </div>

      {/* Bottom Row: Risk & Technical Intelligence */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Quantitative Risk Profile */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex justify-between items-center border-b border-border/80 pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
                Quantitative Risk & Advisory
              </h3>
            </div>
            <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
              portfolioRec?.Signal === "Buy" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
              portfolioRec?.Signal === "Sell" ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" :
              "bg-amber-500/10 text-amber-300 border border-amber-500/20"
            }`}>
              Recommendation: {portfolioRec?.Signal || "—"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-surface-raised/60 rounded-lg border border-border/60">
              <div className="text-[10px] font-mono uppercase text-secondary">VaR (95%)</div>
              <div className="text-base font-bold font-mono text-foreground mt-1">
                {riskMetrics?.var_95 ? `${(riskMetrics.var_95 * 100).toFixed(2)}%` : '---'}
              </div>
            </div>
            <div className="p-3 bg-surface-raised/60 rounded-lg border border-border/60">
              <div className="text-[10px] font-mono uppercase text-secondary">Sharpe Ratio</div>
              <div className="text-base font-bold font-mono text-foreground mt-1">
                {riskMetrics?.sharpe_ratio?.toFixed(2) || '---'}
              </div>
            </div>
            <div className="p-3 bg-surface-raised/60 rounded-lg border border-border/60">
              <div className="text-[10px] font-mono uppercase text-secondary">Exp Return</div>
              <div className={`text-base font-bold font-mono mt-1 ${
                (riskMetrics?.expected_return_pct ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}>
                {riskMetrics?.expected_return_pct !== undefined ? `${riskMetrics.expected_return_pct > 0 ? '+' : ''}${riskMetrics.expected_return_pct.toFixed(2)}%` : '---'}
              </div>
            </div>
            <div className="p-3 bg-surface-raised/60 rounded-lg border border-border/60">
              <div className="text-[10px] font-mono uppercase text-secondary">Allocation</div>
              <div className="text-base font-bold font-mono text-primary mt-1">
                {portfolioRec?.['Weight Allocation'] || '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Technical Momentum & Indicators */}
        {data.length ? (
        <div className="glass-card p-5 space-y-4">
          <div className="flex justify-between items-center border-b border-border/80 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
                Technical Momentum & Indicators
              </h3>
            </div>
            <span className="text-xs font-mono text-secondary">
              Period: {period}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-surface-raised/60 rounded-lg border border-border/60">
              <div className="text-[10px] font-mono uppercase text-secondary">RSI (14)</div>
              <div className="text-base font-bold font-mono text-foreground mt-1">
                {rsiValue.toFixed(1)}
              </div>
              <span className={`text-[10px] font-mono block mt-0.5 ${
                rsiValue > 70 ? "text-rose-400" : rsiValue < 30 ? "text-emerald-400" : "text-secondary"
              }`}>
                {rsiValue > 70 ? "Overbought" : rsiValue < 30 ? "Oversold" : "Neutral"}
              </span>
            </div>
            <div className="p-3 bg-surface-raised/60 rounded-lg border border-border/60">
              <div className="text-[10px] font-mono uppercase text-secondary">MACD</div>
              <div className={`text-base font-bold font-mono mt-1 ${macdValue >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {macdValue.toFixed(2)}
              </div>
              <span className="text-[10px] font-mono text-secondary block mt-0.5">
                {macdValue >= 0 ? "Bullish Cross" : "Bearish Cross"}
              </span>
            </div>
            <div className="p-3 bg-surface-raised/60 rounded-lg border border-border/60">
              <div className="text-[10px] font-mono uppercase text-secondary">SMA Spread</div>
              <div className={`text-base font-bold font-mono mt-1 ${smaSpreadPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {smaSpreadPct >= 0 ? '+' : ''}{smaSpreadPct.toFixed(2)}%
              </div>
              <span className="text-[10px] font-mono text-secondary block mt-0.5">vs 20-Day SMA</span>
            </div>
            <div className="p-3 bg-surface-raised/60 rounded-lg border border-border/60">
              <div className="text-[10px] font-mono uppercase text-secondary">Volatility</div>
              <div className="text-base font-bold font-mono text-foreground mt-1">
                {((latest.Volatility || 0.015) * 100).toFixed(2)}%
              </div>
              <span className="text-[10px] font-mono text-secondary block mt-0.5">10-Day StdDev</span>
            </div>
          </div>
        </div>
        ) : <p className="text-secondary p-6">{stockLoading ? "Loading daily indicators…" : "Daily indicators unavailable"}</p>}

      </div>

    </div>
  );
}
