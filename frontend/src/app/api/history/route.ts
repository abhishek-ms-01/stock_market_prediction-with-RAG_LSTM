import { NextRequest, NextResponse } from "next/server";

const baseURL = "https://raw.githubusercontent.com/abhishek-ms-01/stock_market_prediction-with-RAG_LSTM/forecast-data/";
type RecordRow = [string, string, string, number, string, number, number, number | null];
type Index = {
  updated: string | null; months: string[]; watchlist: string[];
  horizons: number[]; warnings: Record<string, string>;
};

async function read<T>(file: string, version: string): Promise<T> {
  const response = await fetch(baseURL + file + ".json?v=" + encodeURIComponent(version), { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("History snapshot unavailable");
  return response.json();
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const ticker = params.get("ticker");
    const minutes = Number(params.get("minutes"));
    const page = Math.max(1, Number(params.get("page")) || 1);
    const meta = await read<Index>("index", String(Math.floor(Date.now()/60000)));
    const month = params.get("month") || meta.months[0];
    if (month && (!/^\d{4}-\d{2}$/.test(month) || !meta.months.includes(month))) {
      return NextResponse.json({ error: "Unknown month" }, { status: 400 });
    }
    const records = month ? await read<RecordRow[]>(month, meta.updated || "initial") : [];
    const symbols = new Set(meta.watchlist);
    let total = 0, scored = 0, hits = 0, errors = 0;
    const rows = [];
    for (const [symbol, origin, issued, horizon, target, base, predicted, actual] of records) {
      symbols.add(symbol);
      if ((ticker && symbol !== ticker) || (minutes && horizon !== minutes)) continue;
      const correct = actual === null ? null : Number(Math.sign(predicted-base) === Math.sign(actual-base));
      const error = actual === null ? null : Math.abs(predicted-actual)*100/actual;
      if (correct !== null && error !== null) {
        scored++;
        hits += correct;
        errors += error;
      }
      if (total >= (page-1)*25 && total < page*25) {
        rows.push({ticker: symbol, origin, issued, minutes: horizon, target, base, predicted, actual, correct, error});
      }
      total++;
    }
    return NextResponse.json({
      ...meta, month, rows, symbols: Array.from(symbols).sort(), page_size: 25,
      stats: { total, scored, accuracy: scored ? hits*100/scored : null, mape: scored ? errors/scored : null }
    }, { headers: { "Cache-Control": "public, s-maxage=30" } });
  } catch {
    return NextResponse.json({ error: "Could not load cloud history" }, { status: 503 });
  }
}
