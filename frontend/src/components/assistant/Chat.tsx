"use client";

import { useEffect, useRef } from "react";
import { ArrowUp, RotateCcw } from "lucide-react";
import { useAppStore } from "@/store/appStore";
import { useAssistant, useThread } from "@/store/assistant";
import Robot from "./Robot";

const prompts = ["Explain RSI", "Recent headlines", "What is MACD?", "Explain market risk"];

function Reply({text}:{text:string}) {
  return <>{text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part,i) =>
    part.startsWith("**") ? <strong key={i}>{part.slice(2,-2)}</strong> :
    part.startsWith("`") ? <code className="text-primary text-xs" key={i}>{part.slice(1,-1)}</code> : part)}</>;
}

export default function Chat({compact=false}:{compact?:boolean}) {
  const ticker = useAppStore(s => s.ticker);
  const {messages, draft, busy, failed} = useThread(ticker);
  const setDraft = useAssistant(s => s.draft);
  const send = useAssistant(s => s.send);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  },[ticker,messages,busy,failed]);
  useEffect(() => { if (compact) input.current?.focus({preventScroll:true}); },[compact]);
  return <div className="min-h-0 flex-1 flex flex-col">
    <div ref={log} role="log" aria-label={"Conversation about "+ticker}
      className="flex-1 min-h-0 p-4 overflow-y-auto overscroll-contain space-y-4 text-sm leading-relaxed">
      <div className="mx-auto max-w-2xl flex items-start gap-3">
        <Robot className="w-11 shrink-0"/>
        <div>
          <p className="font-semibold text-base">Hi, I’m Pip!</p>
          <p className="text-secondary">Ask me about {ticker}, recent headlines or what an indicator means.</p>
        </div>
      </div>
      {messages.map((m,i) => <div key={i} className="max-w-2xl mx-auto">
        <div className={"whitespace-pre-wrap [overflow-wrap:anywhere] w-fit px-3.5 py-2.5 rounded-2xl "+
          (m.role === "user" ? "ml-auto bg-primary/15 rounded-br-sm text-cyan-50" : "bg-surface-raised rounded-bl-sm")}>
          {m.role === "assistant" ? <Reply text={m.text}/> : m.text}
        </div>
      </div>)}
      {busy && <p className="text-secondary max-w-2xl mx-auto text-xs motion-safe:animate-pulse">Checking {ticker}…</p>}
      {failed && <div className="text-sm max-w-2xl mx-auto text-amber-200">
        Pip couldn’t reach the assistant.
        <button className="ml-2 inline-flex items-center gap-1 underline"
          onClick={() => send(ticker,messages[messages.length-1].text,true)}><RotateCcw size={13}/> Retry</button>
      </div>}
    </div>
    <div className="w-full max-w-3xl mx-auto p-3 shrink-0">
      {!messages.length && <div className="flex flex-wrap gap-1.5 pb-3">
        {prompts.map(text => <button key={text} className="text-xs px-3 py-2 rounded-full border border-border bg-surface-raised hover:text-primary hover:border-primary/60"
          onClick={() => send(ticker,text)}>{text}</button>)}
      </div>}
      <form className="rounded-2xl bg-background border border-border focus-within:border-primary/70 p-2 flex items-center gap-2"
        onSubmit={e => {e.preventDefault(); send(ticker,draft); input.current?.focus();}}>
        <input ref={input} aria-label="Ask Pip" value={draft} onChange={e => setDraft(ticker,e.target.value)}
          placeholder={"Ask about "+ticker+"…"} className="bg-transparent px-2 py-1 min-w-0 flex-1 outline-none text-base sm:text-sm"/>
        <button disabled={busy || !draft.trim()} aria-label="Send question" type="submit"
          className="rounded-xl bg-primary text-background p-2 disabled:opacity-40"><ArrowUp size={19}/></button>
      </form>
    </div>
  </div>;
}
