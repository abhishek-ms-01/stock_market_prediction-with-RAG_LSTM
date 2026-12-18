import { useEffect, useState } from "react";
import { Reader } from "protobufjs/minimal";
import type { StockDataPoint } from "./useStockData";
import holidays from "./closures.json";

type Snapshot = { ticker: string; bars: StockDataPoint[]; source: string; tick?: number };
const minute = 60000;
const ist = (ms: number) => new Date(ms + 330 * minute);
const date = (ms: number) => ist(ms).toISOString().slice(0,10);

export function regularSession(ms: number) {
  const d = ist(ms);
  const m = d.getUTCHours()*60 + d.getUTCMinutes();
  return d.getUTCDay() % 6 !== 0 && m >= 555 && m < 930 && !holidays.includes(date(ms));
}

// Yahoo PricingData fields 1, 2 and 3 carry the exchange symbol, price and trade time.
export function readPrice(encoded: string) {
  const r = Reader.create(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
  let ticker = "", price = 0, time = 0;
  while (r.pos < r.len) {
    const tag = r.uint32();
    if (tag === 10) ticker = r.string();
    else if (tag === 21) price = r.float();
    else if (tag === 24) time = Number(r.sint64());
    else r.skipType(tag & 7);
  }
  return {ticker, price: Math.round(price * 100)/100, time};
}

export function appendPrice(current: Snapshot | null, quote: ReturnType<typeof readPrice>, now: number) {
  const {ticker, price, time} = quote;
  if ((current && current.ticker !== ticker) || !Number.isFinite(price) || price <= 0 ||
      time > now + 5000 || now-time > 90000 || !regularSession(time) || time < (current?.tick || 0)) return current;
  const stamp = new Date(Math.floor(time/minute)*minute).toISOString();
  if (!current) return {ticker,source:"Yahoo stream",tick:time,
    bars:[{Date:stamp,Open:price,High:price,Low:price,Close:price,Volume:0}]};
  const last = current.bars[current.bars.length-1];
  if (last.Date > stamp) return current;
  const bars = last.Date === stamp
    ? [...current.bars.slice(0,-1), {...last, High: Math.max(price,last.High), Low: Math.min(price,last.Low), Close: price}]
    : [...(last.Date.slice(0,10) === stamp.slice(0,10) ? current.bars : []),
       {Date: stamp, Open: price, High: price, Low: price, Close: price, Volume: 0}];
  return {ticker, bars, source: "Yahoo stream", tick: time};
}

export function useIntraday(ticker: string) {
  const [snapshot,setSnapshot] = useState<Snapshot | null>(null);
  const [failed,setFailed] = useState(false);
  const [now,setNow] = useState(Date.now);
  useEffect(() => {
    const controller = new AbortController();
    let socket: WebSocket | undefined;
    let loading = false, next = 0, reconnect = 0;
    setSnapshot(null);
    setFailed(false);
    async function poll() {
      if (loading) return;
      loading = true;
      try {
        const res = await fetch("/api/intraday?ticker=" + encodeURIComponent(ticker),
          {cache:"no-store",signal:controller.signal});
        if (!res.ok) throw new Error();
        const feed: Snapshot = {...await res.json(), ticker};
        if (controller.signal.aborted) return;
        setSnapshot(old => {
          if (!old || old.ticker !== ticker) return feed;
          const a = old.bars[old.bars.length-1], b = feed.bars[feed.bars.length-1];
          if (a.Date > b.Date) return old;
          if (a.Date === b.Date && old.tick && Date.now()-old.tick < 30000) {
            return {...old, bars:[...feed.bars.slice(0,-1), {...a, High:Math.max(a.High,b.High),
              Low:Math.min(a.Low,b.Low), Open:b.Open, Volume:b.Volume}]};
          }
          return feed;
        });
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally { loading = false; }
    }
    function refresh() {
      const ms = Date.now();
      const open = regularSession(ms);
      if (!open || document.hidden) { socket?.close(); socket = undefined; }
      if (document.hidden) return;
      setNow(ms);
      if (ms >= next) {
        poll();
        next = ms + (open ? 15000 : 5*minute);
        const opening = Date.parse(date(ms)+"T09:15:00+05:30");
        if (opening > ms) next = Math.min(next,opening);
      }
      if (!open || socket || ms < reconnect) return;
      const ws = new WebSocket("wss://streamer.finance.yahoo.com/?version=2");
      socket = ws;
      ws.onopen = () => ws.send(JSON.stringify({subscribe:[ticker]}));
      ws.onmessage = e => {
        if (socket !== ws || controller.signal.aborted) return;
        try {
          const payload = JSON.parse(e.data);
          if (payload.type !== "pricing") return;
          const price = readPrice(payload.message);
          if (price.ticker !== ticker) return;
          const at = Date.now();
          setSnapshot(s => appendPrice(s, price, at));
        } catch { /* Ignore non-price messages. HTTP remains available. */ }
      };
      ws.onclose = () => { if (socket === ws) {socket = undefined; reconnect = Date.now()+30000;} };
    }
    function visibility() { next = 0; refresh(); }
    refresh();
    const timer = setInterval(refresh,5000);
    document.addEventListener("visibilitychange",visibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange",visibility);
      controller.abort();
      socket?.close();
    };
  },[ticker]);
  const feed = snapshot?.ticker === ticker ? snapshot : null;
  const bars = feed?.bars || [];
  const stamp = feed?.tick || (bars.length ? Date.parse(bars[bars.length-1].Date) : 0);
  const age = Math.max(0,now-stamp);
  const open = regularSession(now);
  const status = !feed ? failed ? "Intraday feed unavailable" : "Connecting to market data…"
    : !open ? "Market closed" : age >= 90000 ? "Delayed · " + Math.floor(age/minute) + " min old"
    : feed.tick ? "Last trade" : "1 min candles";
  const label = feed ? [status,feed.source,ist(stamp).toISOString().slice(0,19).replace("T"," ")+" IST",
    failed ? "Refresh failed" : ""].filter(Boolean).join(" · ") : status;
  return {bars, label, delayed: failed || (open && age >= 90000), failed};
}
