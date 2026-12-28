"use client";

import { useEffect, useState } from "react";
import { regularSession } from "@/hooks/useIntraday";
import { Clock, ChevronLeft, ChevronRight } from "lucide-react";

type Forecast = {
  ticker: string; origin: string; issued: string | null; target: string; minutes: number;
  base: number; predicted: number; actual: number | null; correct: number | null;
  error: number | null; previous?: number; signal?: string; confidence?: number;
};
type Threshold = {
  minimum: number; count: number; hits: number; sessions: number;
  recentCount: number; recentHits: number;
};
type HistoryData = {
  thresholds?: Threshold[];
  updated?: string | null; days?: string[]; months?: string[]; month?: string;
  rows: Forecast[]; symbols: string[]; horizons: number[]; watchlist: string[];
  state?: "checked" | "waiting" | "running" | "closed" | "handoff" | "failed";
  run_id?: string; today?: number; latest?: string | null;
  page_size: number; warnings: Record<string,string>;
  news_rows?: number; threshold?: number;
  comparison?: {previous: number; previousError: number; up: number; down: number;
    momentum: number; reversal: number; active: number; coverage: number; selected: number | null};
  stats: { total: number; scored: number; accuracy: number | null; mape: number | null };
};

const money = (price: number | null) => price === null ? "—" : price.toFixed(2);
const percent = (value: number | null) => value === null ? "—" : value.toFixed(2) + "%";
const control = "rounded-lg border border-border bg-surface px-3 py-2 text-sm disabled:opacity-40 hover:border-primary/60";

function ThresholdPanel({levels, total, day}: {levels: Threshold[]; total: number; day: string}) {
  const [expanded, setExpanded] = useState(false);
  const summary = [55, 60, 65, 70, 71, 72, 73, 74, 75, 80];
  const ratio = (hits: number, count: number) => count
    ? percent(100 * hits / count) + " (" + hits.toLocaleString() + "/" + count.toLocaleString() + ")"
    : "No signals";
  return <section className="rounded-xl border border-border bg-surface overflow-hidden text-sm">
    <div className="p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">High-confidence forecasts · exploratory</h2>
        <button className={control} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show summary" : "Show all 26 thresholds"}
        </button>
      </div>
      <p className="text-secondary">Each row includes every matching forecast at or above the minimum model score.
        Coverage is the share of {total.toLocaleString()} scored forecasts retained. The live cutoff stays at 55%.</p>
      <p className="text-amber-300">Small samples and overlapping forecasts can exaggerate accuracy.
        {day ? " Clear the trading day filter to compare periods." :
          " Check whether results repeat in the final 10 sessions. No signals means accuracy could not be measured."}</p>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-right whitespace-nowrap tabular-nums">
        <thead className="text-secondary bg-surface-raised">
          <tr>{["Min score", "Accuracy (correct/total)", "Coverage", "Days with signals",
            ...(day ? [] : ["First 20 days", "Final 10 days"])].map(name =>
              <th key={name} className="p-3 font-medium first:text-left">{name}</th>)}</tr>
        </thead>
        <tbody>{levels.filter(l => expanded || summary.includes(l.minimum)).map(l =>
          <tr key={l.minimum} className="border-t border-border hover:bg-surface-raised/50">
            <th scope="row" className="p-3 text-left font-medium">{l.minimum}%</th>
            <td className="p-3">{ratio(l.hits, l.count)}</td>
            <td className="p-3">{(100*l.count/total).toFixed(3)}%</td>
            <td className="p-3">{l.sessions}</td>
            {!day && <>
              <td className="p-3">{ratio(l.hits-l.recentHits, l.count-l.recentCount)}</td>
              <td className="p-3">{ratio(l.recentHits, l.recentCount)}</td>
            </>}
          </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

function WorkerStatus({data}:{data:HistoryData}) {
  const now = Date.now();
  const open = regularSession(now);
  const today = new Date(now + 330*60000).toISOString().slice(0,10);
  const current = data.updated?.startsWith(today);
  const stale = !data.updated || now-Date.parse(data.updated)>12*60000;
  const recent = data.latest && now-Date.parse(data.latest)<12*60000;
  const failed = current && data.state === "failed";
  let note = "Market closed · The first eligible forecast is at 09:20 IST on a trading day.";
  if (failed) note = "The worker finished without saving forecasts. Check the run log.";
  else if (open) {
    if (stale) note = "Worker update overdue. No recent checkpoint has reached History.";
    else if (data.state === "handoff") note = "Handing over to the next cloud worker.";
    else if (data.state !== "running") note = "Market open · Awaiting a collection checkpoint.";
    else if (!recent) note = "Worker connected · Waiting for fresh, completed five-minute candles.";
    else note = "Collecting forecasts · Last forecast origin " + data.latest?.slice(11,16) + " IST.";
  } else if (current && data.state === "waiting" && now < Date.parse(today+"T09:15:00+05:30")) {
    note = "Worker ready · Market opens at 09:15 IST. First forecasts are due after the 09:20 candle closes.";
  } else if (current && data.state === "checked") {
    note = "Feed check completed · No predictions are made during a diagnostic check.";
  }
  const url = "https://github.com/abhishek-ms-01/stock_market_prediction-with-RAG_LSTM/actions/";
  return <div role="status" className="rounded-xl border border-border bg-surface p-4 flex flex-wrap items-center gap-3 justify-between text-sm">
    <div>
      <p className={failed || (open && stale) ? "text-amber-300" : "text-foreground"}>{note}</p>
      <p className="text-xs text-secondary mt-1">Today · {current ? data.today ?? 0 : 0} forecasts published across all symbols and horizons</p>
    </div>
    <a className="text-primary hover:underline" href={url + (data.run_id ? "runs/"+data.run_id : "workflows/market.yml")} target="_blank" rel="noreferrer">Worker log ↗</a>
  </div>;
}

export default function HistoryPage() {
  const [backtest, setBacktest] = useState(false);
  return <>
    <div className="flex gap-2" role="group" aria-label="History source">
      {[false, true].map(mode => <button key={String(mode)} aria-pressed={mode === backtest}
        className={control + (mode === backtest ? " text-primary border-primary font-semibold" : " text-secondary")}
        onClick={() => setBacktest(mode)}>{mode ? "Backtest History" : "Live History"}</button>)}
    </div>
    <Results key={String(backtest)} backtest={backtest} />
  </>;
}

function Results({backtest}: {backtest: boolean}) {
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [ticker, setTicker] = useState("");
  const [minutes, setMinutes] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<HistoryData>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ month, ticker, minutes: minutes || "0", page: String(page) });
    if (backtest) {
      params.set("source", "backtest");
      params.set("day", day);
    }
    async function refresh() {
      try {
        const response = await fetch(
          "/api/history?" + params,
          { signal: controller.signal, cache: "no-store" }
        );
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!controller.signal.aborted) {
          setData(result);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    setData(undefined);
    refresh();
    const timer = backtest ? undefined : setInterval(refresh, 30000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [ticker, minutes, page, month, backtest, day]);

  const stats = data?.stats;
  const comparison = data?.comparison;
  const pages = data ? Math.ceil(data.stats.total / data.page_size) : 0;
  return (
    <>
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{backtest ? "Historical simulation" : "Prediction history"}</h1>
          <p className="text-secondary text-sm mt-1">NSE &amp; BSE · Daily random selection · Prices in ₹ · Times in IST</p>
        </div>
        {data && <span className="flex items-center gap-2 text-sm text-secondary">
          <Clock size={16} className="text-primary" />
          {data.updated ? (backtest ? "Simulated on · " : "Cloud update · ") + data.updated.slice(0, 16).replace("T", " ") + " IST" : "No worker update received"}
        </span>}
      </div>
      {failed && <p role="alert" className="text-warning">History unavailable. {backtest ? <button className="underline" onClick={() => window.location.reload()}>Reload page</button> : "Retrying in 30 seconds."}</p>}
      {!data && !failed && <p className="text-secondary">Loading history…</p>}
      {data && stats && <>
        {backtest ? <div className="rounded-xl border border-border bg-surface p-4 text-sm">
          <p className="font-semibold text-primary">{data.days?.length} trading days · {data.days?.at(-1)} to {data.days?.[0]} · 3 NSE and 3 BSE stocks drawn daily</p>
          <p className="text-secondary mt-1">Each horizon uses an LSTM and XGBoost trained on earlier sessions, with a new fit every five trading days.
            Inputs include Yahoo Finance candles and available Google News headlines from the prior three calendar days.
            Across the full backtest, {data.news_rows?.toLocaleString()} forecasts had recent headlines. Missing news is neutral. The same candle pairs are used for both models.
            These results are excluded from live accuracy.</p>
        </div> : <WorkerStatus data={data}/>}
        <div className="flex flex-wrap gap-3 items-center">
          {backtest && <select className={control} aria-label="Trading day" value={day} onChange={e => { setDay(e.target.value); setTicker(""); setPage(1); }}>
            <option value="">All trading days</option>
            {data.days?.map(d => <option key={d}>{d}</option>)}
          </select>}
          {!!data.months?.length && <select className={control} aria-label="Month" value={month || data.month} onChange={e => { setMonth(e.target.value); setTicker(""); setPage(1); }}>
            {data.months.map(m => <option key={m}>{m}</option>)}
          </select>}
          <select className={control} aria-label="Stock" value={ticker} onChange={e => { setTicker(e.target.value); setPage(1); }}>
            <option value="">All stocks</option>
            {data.symbols.map(s => <option key={s}>{s}</option>)}
          </select>
          <select className={control} aria-label="Horizon" value={minutes} onChange={e => { setMinutes(e.target.value); setPage(1); }}>
            <option value="">All horizons</option>
            {data.horizons.map(m => <option key={m} value={m}>{m} min</option>)}
          </select>
          <span className="text-secondary text-sm">{backtest ? data.symbols.length + " symbols" : "Watchlist · " + data.watchlist.join(", ")}</span>
        </div>
        {Object.entries(data.warnings).map(([symbol, message]) =>
          <p key={symbol} className="text-warning text-sm">{symbol} · {message}</p>)}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          {[["Direction accuracy", percent(stats.accuracy)], ["Mean absolute % error", percent(stats.mape)],
            ["Scored", stats.scored], backtest ? ["Trading days", day ? 1 : data.days?.length] : ["Awaiting price", stats.total - stats.scored]].map(([label, value]) =>
            <div key={label} className="rounded-xl bg-surface border border-border p-4">
              <p className="text-secondary text-sm">{label}</p>
              <p className="font-numbers text-2xl font-semibold mt-2">{value}</p>
            </div>)}
        </div>
        {comparison && <section className="rounded-xl bg-surface border border-border p-4 space-y-3 text-sm">
          <h2 className="font-semibold">Direction accuracy · same forecasts</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {[["New ensemble", stats.accuracy], ["Previous LSTM", comparison.previous],
              ["Always up", comparison.up], ["Always down", comparison.down],
              ["Follow last candle", comparison.momentum], ["Reverse last candle", comparison.reversal]
            ].map(([label,value]) => <div key={label} className="flex justify-between gap-2 border-b border-border pb-2">
              <span className="text-secondary">{label}</span><strong>{percent(value as number)}</strong>
            </div>)}
          </div>
          <p>Previous mean absolute error {percent(comparison.previousError)} · New {percent(stats.mape)}</p>
          <p className="text-secondary">Below {percent((data.threshold ?? 0.55)*100)} model confidence the signal is HOLD.
            All rows count above, including HOLD. The {comparison.active.toLocaleString()} directional signals
            ({percent(comparison.coverage)} of forecasts) scored {percent(comparison.selected)} accuracy.
            Scores are uncalibrated.</p>
        </section>}
        {backtest && data.thresholds && stats.scored > 0 &&
          <ThresholdPanel levels={data.thresholds} total={stats.scored} day={day} />}
        <section className="rounded-xl bg-surface border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm whitespace-nowrap">
              <thead className="bg-surface-raised text-secondary">
                <tr>{["Stock","Bar close",...(backtest ? [] : ["Issued"]),"Horizon","Target","Start ₹",...(backtest ? ["Previous ₹"] : []),"Signal","Score","Predicted ₹","Actual ₹","Error","Direction"].map(h =>
                  <th key={h} className="p-3 font-medium first:text-left">{h}</th>)}</tr>
              </thead>
              <tbody className="font-mono text-xs">
                {data.rows.map(r => <tr key={r.ticker+r.origin+r.minutes} className="border-t border-border hover:bg-surface-raised/50">
                  <td className="p-3 text-left font-semibold">{r.ticker}</td>
                  <td className="p-3">{r.origin.slice(0,16).replace("T"," ")}</td>
                  {!backtest && <td className="p-3 text-secondary">{r.issued?.slice(11,19)}</td>}
                  <td className="p-3">{r.minutes}m</td>
                  <td className="p-3">{r.target.slice(11,16)}</td>
                  <td className="p-3">{money(r.base)}</td>
                  {backtest && <td className="p-3">{money(r.previous ?? null)}</td>}
                  <td className="p-3">{r.signal ?? "—"}</td>
                  <td className="p-3">{percent(r.confidence == null ? null : r.confidence*100)}</td>
                  <td className="p-3 text-primary">{r.predicted > r.base ? "↑" : r.predicted < r.base ? "↓" : "→"} {money(r.predicted)}</td>
                  <td className="p-3">{money(r.actual)}</td>
                  <td className="p-3">{percent(r.error)}</td>
                  <td className={"p-3 " + (r.correct === null ? "text-secondary" : r.correct ? "text-bullish" : "text-rose-400")}>
                    {r.correct === null ? "Pending" : r.correct ? "Correct" : "Incorrect"}
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
          {!stats.total && <div className="p-10 text-center">
            <p className="font-semibold">{ticker || minutes || month ? "No forecasts match these filters" : "No forecasts published yet"}</p>
            <p className="text-secondary text-sm mt-2">Only automated forecasts are recorded. Manual terminal predictions and broker orders do not appear here.</p>
          </div>}
          {pages > 1 && <div className="flex justify-end gap-3 items-center border-t border-border p-3 text-sm">
            <button aria-label="Previous page" className={control} disabled={page===1} onClick={() => setPage(page-1)}><ChevronLeft size={16}/></button>
            {page} / {pages}
            <button aria-label="Next page" className={control} disabled={page>=pages} onClick={() => setPage(page+1)}><ChevronRight size={16}/></button>
          </div>}
        </section>
        <p className="text-sm text-secondary leading-relaxed">
          Horizons start at the bar close. Direction compares each predicted and actual move with the starting price.
          Error measures the absolute price difference as a percentage of the actual price.
          {backtest ? "Metrics use all matching simulations across pages. Direction uses unrounded prices." :
            "HOLD indicates a model score below 55%. All scored forecasts in the selected month count. Closing prices are checked at the next session if still pending."}
        </p>
      </>}
    </>
  );
}
