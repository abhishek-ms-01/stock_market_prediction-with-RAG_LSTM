"use client";

import { useEffect, useState } from "react";
import { Clock, ChevronLeft, ChevronRight } from "lucide-react";

type Forecast = {
  ticker: string; origin: string; issued: string; target: string; minutes: number;
  base: number; predicted: number; actual: number | null; correct: number | null;
  error: number | null;
};
type HistoryData = {
  updated?: string | null; months?: string[]; month?: string;
  rows: Forecast[]; symbols: string[]; horizons: number[]; watchlist: string[];
  page_size: number; enabled: boolean; market_open: boolean; warnings: Record<string,string>;
  stats: { total: number; scored: number; accuracy: number | null; mape: number | null };
};

const money = (price: number | null) => price === null ? "—" : price.toFixed(2);
const percent = (value: number | null) => value === null ? "—" : value.toFixed(2) + "%";
const control = "rounded-lg border border-border bg-surface px-3 py-2 text-sm disabled:opacity-40 hover:border-primary/60";

export default function HistoryPage() {
  const [month, setMonth] = useState("");
  const [ticker, setTicker] = useState("");
  const [minutes, setMinutes] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<HistoryData>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ month, ticker, minutes: minutes || "0", page: String(page) });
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
    const timer = setInterval(refresh, 30000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [ticker, minutes, page, month]);

  const stats = data?.stats;
  const pages = data ? Math.ceil(data.stats.total / data.page_size) : 0;
  return (
    <>
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Prediction history</h1>
          <p className="text-secondary text-sm mt-1">NSE &amp; BSE · Daily random selection · Prices in ₹ · Times in IST</p>
        </div>
        {data && <span className="flex items-center gap-2 text-sm text-secondary">
          <Clock size={16} className="text-primary" />
          {data.updated ? "Cloud update · " + data.updated.slice(0, 16).replace("T", " ") + " IST" : "Cloud · Awaiting first session"}
        </span>}
      </div>
      {failed && <p role="alert" className="text-warning">History unavailable. Retrying in 30 seconds.</p>}
      {!data && !failed && <p className="text-secondary">Loading history…</p>}
      {data && stats && <>
        <div className="flex flex-wrap gap-3 items-center">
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
          <span className="text-secondary text-sm">Watchlist · {data.watchlist.join(", ")}</span>
        </div>
        {Object.entries(data.warnings).map(([symbol, message]) =>
          <p key={symbol} className="text-warning text-sm">{symbol} · {message}</p>)}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          {[["Direction accuracy", percent(stats.accuracy)], ["Mean absolute % error", percent(stats.mape)],
            ["Scored", stats.scored], ["Awaiting price", stats.total - stats.scored]].map(([label, value]) =>
            <div key={label} className="rounded-xl bg-surface border border-border p-4">
              <p className="text-secondary text-sm">{label}</p>
              <p className="font-numbers text-2xl font-semibold mt-2">{value}</p>
            </div>)}
        </div>
        <section className="rounded-xl bg-surface border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm whitespace-nowrap">
              <thead className="bg-surface-raised text-secondary">
                <tr>{["Stock","Bar close","Issued","Horizon","Target","Start ₹","Predicted ₹","Actual ₹","Error","Direction"].map(h =>
                  <th key={h} className="p-3 font-medium first:text-left">{h}</th>)}</tr>
              </thead>
              <tbody className="font-mono text-xs">
                {data.rows.map(r => <tr key={r.ticker+r.origin+r.minutes} className="border-t border-border hover:bg-surface-raised/50">
                  <td className="p-3 text-left font-semibold">{r.ticker}</td>
                  <td className="p-3">{r.origin.slice(0,16).replace("T"," ")}</td>
                  <td className="p-3 text-secondary">{r.issued.slice(11,19)}</td>
                  <td className="p-3">{r.minutes}m</td>
                  <td className="p-3">{r.target.slice(11,16)}</td>
                  <td className="p-3">{money(r.base)}</td>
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
            <p className="font-semibold">No forecasts yet</p>
            <p className="text-secondary text-sm mt-2">Tracking uses completed five-minute candles from 09:20 IST during regular NSE and BSE sessions.</p>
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
          Only scored forecasts in the selected month count. Closing prices are checked at the next session if still pending.
        </p>
      </>}
    </>
  );
}
