import { NextRequest, NextResponse } from "next/server";
import instruments from "./instruments.json";
import type { StockDataPoint } from "@/hooks/useStockData";

type Feed = { source: string; bars: StockDataPoint[] };
type Candle = [string, number, number, number, number, number];
const keys: Record<string, string> = instruments;

async function get(url: string) {
  const response = await fetch(url, {
    cache: "no-store", signal: AbortSignal.timeout(4500),
    headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" }
  });
  if (!response.ok) throw new Error("Market feed unavailable");
  return response.json();
}

function normalize(source: string, rows: Candle[]): Feed {
  const byMinute = new Map<number, StockDataPoint>();
  for (const [stamp, Open, High, Low, Close, Volume] of rows) {
    const time = Math.floor(Date.parse(stamp) / 60000) * 60000;
    const minute = (time / 60000 + 330) % 1440;
    if (!Number.isFinite(time) || time > Date.now() || minute < 555 || minute >= 930) continue;
    if (![Open, High, Low, Close].every(p => Number.isFinite(p) && p > 0)) continue;
    if (High < Math.max(Open, Close) || Low > Math.min(Open, Close)) continue;
    if (!byMinute.has(time)) byMinute.set(time, {
      Date: new Date(time).toISOString(), Open, High, Low, Close, Volume: Volume || 0
    });
  }
  const bars = Array.from(byMinute.values()).sort((a,b) => a.Date.localeCompare(b.Date));
  if (!bars.length) throw new Error("No regular-session bars");
  return {source, bars};
}

async function yahoo(ticker: string) {
  const json = await get("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(ticker) + "?range=1d&interval=1m");
  const result = json.chart.result[0];
  if (result.meta.symbol !== ticker) throw new Error("Unexpected instrument");
  const q = result.indicators.quote[0];
  return normalize("Yahoo Finance", result.timestamp.map((t: number, i: number) =>
    [new Date(t * 1000).toISOString(), q.open[i], q.high[i], q.low[i], q.close[i], q.volume[i]]));
}

async function upstox(ticker: string) {
  const isin = keys[ticker.slice(0,-3)];
  if (!isin) throw new Error("Unmapped instrument");
  const key = (ticker.endsWith(".BO") ? "BSE_EQ|" : "NSE_EQ|") + isin;
  const json = await get("https://api.upstox.com/v3/historical-candle/intraday/" + encodeURIComponent(key) + "/minutes/1");
  return normalize("Upstox", json.data.candles);
}

export async function GET(request: NextRequest) {
  const ticker = request.nextUrl.searchParams.get("ticker")?.toUpperCase() || "";
  if (!/^[A-Z0-9&.-]{1,25}\.(NS|BO)$/.test(ticker)) {
    return NextResponse.json({error: "Choose an NSE or BSE symbol"}, {status: 400});
  }
  // A candle from the current minute cannot be beaten by a later minute yet.
  // Otherwise wait for both sources so a fast but stale feed cannot win.
  const requests = [upstox(ticker), yahoo(ticker)];
  const first = await Promise.any(requests).catch(() => null);
  if (first && Date.parse(first.bars[first.bars.length-1].Date) === Math.floor(Date.now()/60000)*60000) {
    return NextResponse.json(first,{headers:{"Cache-Control":"public, s-maxage=5"}});
  }
  const results = await Promise.allSettled(requests);
  const feeds = results.flatMap(r => r.status === "fulfilled" ? [r.value] : []);
  feeds.sort((a,b) => b.bars[b.bars.length-1].Date.localeCompare(a.bars[a.bars.length-1].Date));
  if (!feeds.length) return NextResponse.json({error: "No candles available"}, {status: 503});
  return NextResponse.json(feeds[0], {headers: {"Cache-Control":"public, s-maxage=5"}});
}
