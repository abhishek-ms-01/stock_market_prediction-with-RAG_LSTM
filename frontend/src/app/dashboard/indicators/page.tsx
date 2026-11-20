"use client";

import { Activity, Newspaper, ExternalLink, TrendingUp, TrendingDown, Clock, ShieldCheck } from "lucide-react";
import { useAppStore } from "@/store/appStore";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const DynamicResponsiveContainer = dynamic(() => import("recharts").then(mod => mod.ResponsiveContainer), { ssr: false });
const DynamicLineChart = dynamic(() => import("recharts").then(mod => mod.LineChart), { ssr: false });
const DynamicLine = dynamic(() => import("recharts").then(mod => mod.Line), { ssr: false });
const DynamicXAxis = dynamic(() => import("recharts").then(mod => mod.XAxis), { ssr: false });
const DynamicYAxis = dynamic(() => import("recharts").then(mod => mod.YAxis), { ssr: false });
const DynamicCartesianGrid = dynamic(() => import("recharts").then(mod => mod.CartesianGrid), { ssr: false });
const DynamicTooltip = dynamic(() => import("recharts").then(mod => mod.Tooltip), { ssr: false });

export default function NewsAndIndicatorsPage() {
  const { ticker, period, stockName } = useAppStore();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function fetchIndicators() {
      setLoading(true);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/indicators?ticker=${ticker}&period=${period}`);
        if (!res.ok) throw new Error("Failed to fetch indicators & news data");
        const json = await res.json();
        if (mounted) {
          setData(json);
          setError(null);
        }
      } catch (err: any) {
        if (mounted) setError(err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchIndicators();
    return () => { mounted = false; };
  }, [ticker, period]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs text-secondary font-mono tracking-wider">RETRIEVING LIVE CATALYSTS...</span>
        </div>
      </div>
    );
  }
  
  if (error || !data) {
    return (
      <div className="flex items-center justify-center h-96 text-rose-400 font-mono text-sm">
        Error: {error || "No data received"}
      </div>
    );
  }

  const { indicators, news, chart_data } = data;

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-primary" /> News Catalysts & Technical Signals
          </h1>
          <p className="text-secondary text-xs mt-0.5 font-mono">
            Semantic event retrieval & momentum oscilators for {stockName || ticker}
          </p>
        </div>
      </div>

      {/* Breaking News Feed Section */}
      <div className="glass-card p-5">
        <div className="flex justify-between items-center mb-4 border-b border-border/80 pb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold tracking-wide uppercase text-foreground">
              Semantic News Feed & Event Catalysts
            </h2>
          </div>
          <span className="text-xs font-mono text-secondary">
            {news?.length || 0} Retrieved Articles
          </span>
        </div>

        {news && news.length > 0 ? (
          <div className="space-y-3">
            {news.map((item: any, i: number) => {
              const sentimentVal = typeof item.sentiment === 'number' ? item.sentiment : 0.0;
              const isPositive = sentimentVal > 0.05;
              const isNegative = sentimentVal < -0.05;

              return (
                <div 
                  key={i} 
                  className="p-3.5 rounded-xl bg-surface-raised/40 hover:bg-surface-raised/80 border border-border/60 transition-colors flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
                >
                  <div className="space-y-1 max-w-3xl">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                        isPositive ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                        isNegative ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" :
                        "bg-surface border border-border text-secondary"
                      }`}>
                        {isPositive ? "POSITIVE" : isNegative ? "NEGATIVE" : "NEUTRAL"} ({sentimentVal.toFixed(2)})
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                        {item.event || "General Event"}
                      </span>
                      {item.source && (
                        <span className="text-[11px] text-secondary font-mono">
                          via {item.source}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-medium text-foreground hover:text-primary transition-colors">
                      {item.title}
                    </h3>
                  </div>

                  {item.url && (
                    <a 
                      href={item.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="shrink-0 p-1.5 rounded-lg bg-surface border border-border hover:border-primary text-secondary hover:text-primary transition-colors"
                      title="Open article"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-secondary font-mono">
            No breaking catalysts retrieved for this ticker session.
          </div>
        )}
      </div>

      {/* Momentum Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* RSI Chart */}
        <div className="glass-card p-5">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
              Relative Strength Index (RSI 14)
            </h3>
            <span className="text-xs font-mono text-secondary">Thresholds: 70 / 30</span>
          </div>
          <div className="h-56">
            <DynamicResponsiveContainer width="100%" height="100%">
              <DynamicLineChart data={chart_data}>
                <DynamicCartesianGrid strokeDasharray="3 3" stroke="rgba(32, 45, 69, 0.3)" vertical={false} />
                <DynamicXAxis dataKey="Date" stroke="#8B9DC3" tick={{fill: '#8B9DC3', fontSize: 10}} />
                <DynamicYAxis domain={[0, 100]} stroke="#8B9DC3" tick={{fill: '#8B9DC3', fontSize: 10}} />
                <DynamicTooltip contentStyle={{ backgroundColor: 'rgba(16, 22, 37, 0.95)', borderColor: '#202D45', borderRadius: 8 }} />
                <DynamicLine type="step" dataKey={() => 70} stroke="#f43f5e" strokeWidth={1} dot={false} strokeDasharray="4 4" />
                <DynamicLine type="step" dataKey={() => 30} stroke="#10b981" strokeWidth={1} dot={false} strokeDasharray="4 4" />
                <DynamicLine type="monotone" dataKey="RSI" stroke="#00F2FE" strokeWidth={2} dot={false} />
              </DynamicLineChart>
            </DynamicResponsiveContainer>
          </div>
        </div>

        {/* MACD Chart */}
        <div className="glass-card p-5">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-foreground">
              MACD Divergence
            </h3>
            <span className="text-xs font-mono text-secondary">Fast 12 · Slow 26</span>
          </div>
          <div className="h-56">
            <DynamicResponsiveContainer width="100%" height="100%">
              <DynamicLineChart data={chart_data}>
                <DynamicCartesianGrid strokeDasharray="3 3" stroke="rgba(32, 45, 69, 0.3)" vertical={false} />
                <DynamicXAxis dataKey="Date" stroke="#8B9DC3" tick={{fill: '#8B9DC3', fontSize: 10}} />
                <DynamicYAxis stroke="#8B9DC3" tick={{fill: '#8B9DC3', fontSize: 10}} />
                <DynamicTooltip contentStyle={{ backgroundColor: 'rgba(16, 22, 37, 0.95)', borderColor: '#202D45', borderRadius: 8 }} />
                <DynamicLine type="monotone" dataKey="MACD" stroke="#f59e0b" strokeWidth={2} dot={false} />
              </DynamicLineChart>
            </DynamicResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
