import { thresholdStudy } from "./thresholds";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

const repository = "abhishek-ms-01/stock_market_prediction-with-RAG_LSTM";

// Resolve once for both files. A moving branch URL can serve an older index
// even after a successful push, or a different revision from the monthly file.
async function revision() {
  try {
    const result = await fetch("https://api.github.com/repos/" + repository + "/git/ref/heads/forecast-data", {
      headers: {Accept:"application/vnd.github+json", "User-Agent":"AlphaTrade-History"},
      next: {revalidate:90}, signal:AbortSignal.timeout(3500)
    });
    if (result.ok) {
      const sha = (await result.json()).object?.sha;
      if (typeof sha === "string" && /^[0-9a-f]{40}$/.test(sha)) return sha;
    }
  } catch { /* Use the public branch URL when GitHub's API is unavailable. */ }
  return "forecast-data";
}
type RecordRow = [string, string, string | null, number, string, number, number, number | null, (number | null)?, (number | null)?, number?];
type Index = {
  updated: string | null; threshold?: number; months?: string[]; days?: string[]; watchlist: string[];
  horizons: number[]; warnings: Record<string, string>;
};

async function read<T>(file: string, version: string): Promise<T> {
  const url = "https://raw.githubusercontent.com/" + repository + "/" + version + "/" + file + ".json";
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("History snapshot unavailable");
  return response.json();
}

type Snapshot = Index & {records: RecordRow[]};
let snapshot: Snapshot | undefined;

function backtest() {
  if (!snapshot) {
    const file = readFileSync(path.join(process.cwd(), "data/ensemble.json.gz"));
    snapshot = JSON.parse(gunzipSync(file).toString()) as Snapshot;
  }
  return snapshot;
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const ticker = params.get("ticker");
    const minutes = Number(params.get("minutes"));
    const page = Math.max(1, Number(params.get("page")) || 1);
    const simulated = params.get("source") === "backtest";
    const day = simulated ? params.get("day") : null;
    let ref, month, records: RecordRow[], meta: Index;
    if (simulated) {
      const {records: replay, ...details} = backtest();
      meta = details;
      records = replay;
      if (day && !meta.days?.includes(day)) {
        return NextResponse.json({ error: "Unknown session" }, { status: 400 });
      }
    } else {
      ref = await revision();
      meta = await read<Index>("index", ref);
      month = params.get("month") || meta.months?.[0];
      if (month && (!/^\d{4}-\d{2}$/.test(month) || !meta.months?.includes(month))) {
        return NextResponse.json({ error: "Unknown month" }, { status: 400 });
      }
      records = month ? await read<RecordRow[]>(month, ref) : [];
    }
    const study = simulated ? thresholdStudy(meta.days ?? []) : undefined;
    const symbols = new Set(meta.watchlist);
    let total = 0, scored = 0, hits = 0, errors = 0;
    let previousHits = 0, previousError = 0, active = 0, selectedHits = 0;
    let up = 0, down = 0, momentum = 0, reversal = 0;
    const rows = [];
    for (const [symbol, origin, issued, horizon, target, base, predicted, actual, previous, probability, trend] of records) {
      if (day && !origin.startsWith(day)) continue;
      symbols.add(symbol);
      if ((ticker && symbol !== ticker) || (minutes && horizon !== minutes)) continue;
      const correct = actual === null ? null : Number(Math.sign(predicted-base) === Math.sign(actual-base));
      const error = actual === null ? null : Math.abs(predicted-actual)*100/actual;
      const confidence = probability == null ? undefined : Math.max(probability, 1-probability);
      const signal = confidence === undefined ? undefined : confidence < (meta.threshold ?? 0.55)
        ? "HOLD" : predicted > base ? "UP" : "DOWN";
      if (simulated && actual !== null && previous != null && trend !== undefined) {
        const direction = Math.sign(actual-base);
        previousHits += Number(Math.sign(previous-base) === direction);
        previousError += Math.abs(previous-actual)*100/actual;
        up += Number(direction > 0);
        down += Number(direction < 0);
        momentum += Number(direction === trend);
        reversal += Number(direction === -trend);
        if (signal && signal !== "HOLD") {
          active++;
          selectedHits += correct ?? 0;
        }
      }
      if (correct !== null && error !== null) {
        if (confidence !== undefined) study?.add(origin, confidence, correct);
        scored++;
        hits += correct;
        errors += error;
      }
      if (total >= (page-1)*25 && total < page*25) {
        rows.push({ticker: symbol, origin, issued, minutes: horizon, target, base, predicted, actual, correct, error, previous, signal, confidence});
      }
      total++;
    }
    return NextResponse.json({
      ...meta, source: simulated ? "backtest" : "live", revision:ref, month, rows, symbols: Array.from(symbols).sort(), page_size: 25,
      thresholds: study?.results(),
      comparison: simulated && scored ? {
        previous: previousHits*100/scored, previousError: previousError/scored,
        up: up*100/scored, down: down*100/scored, momentum: momentum*100/scored, reversal: reversal*100/scored,
        active, coverage: active*100/scored, selected: active ? selectedHits*100/active : null
      } : undefined,
      stats: { total, scored, accuracy: scored ? hits*100/scored : null, mape: scored ? errors/scored : null }
    }, { headers: { "Cache-Control": "public, s-maxage=30" } });
  } catch {
    return NextResponse.json({ error: "Could not load cloud history" }, { status: 503 });
  }
}
