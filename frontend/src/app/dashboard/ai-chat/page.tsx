"use client";

import Chat from "@/components/assistant/Chat";
import Robot from "@/components/assistant/Robot";
import { useAppStore } from "@/store/appStore";

export default function AIChatPage() {
  const { ticker, stockName } = useAppStore();
  return <section className="h-[calc(100dvh-165px)] md:h-[calc(100dvh-145px)] min-h-[340px] max-w-4xl mx-auto flex flex-col rounded-3xl border border-border bg-surface overflow-hidden">
    <header className="flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-primary/10 to-transparent border-b border-border">
      <Robot className="w-12"/>
      <div>
        <h1 className="text-lg font-semibold">Pip · AI Financial Assistant</h1>
        <p className="text-sm text-secondary">{stockName} <span className="text-primary font-mono">{ticker}</span></p>
      </div>
    </header>
    <Chat/>
  </section>;
}
