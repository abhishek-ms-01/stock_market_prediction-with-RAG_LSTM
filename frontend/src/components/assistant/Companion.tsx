"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect, useRef, useState} from "react";
import {Maximize2, X, ArrowLeftRight} from "lucide-react";
import {useAppStore} from "@/store/appStore";
import {useThread} from "@/store/assistant";
import Chat from "./Chat";
import Robot from "./Robot";

export default function Companion() {
  const [open,setOpen] = useState(false);
  const [left,setLeft] = useState(false);
  const [position,setPosition] = useState<{x:number;y:number} | null>(null);
  const drag = useRef<{x:number;y:number;dx:number;dy:number} | null>(null);
  const moved = useRef(false);
  const pathname = usePathname();
  const ticker = useAppStore(s => s.ticker);
  const menu = useAppStore(s => s.mobileMenuOpen);
  const {busy} = useThread(ticker);
  const launcher = useRef<HTMLButtonElement>(null);
  const full = pathname === "/dashboard/ai-chat";
  function close() {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus({preventScroll:true}));
  }
  useEffect(() => {
    if (full || menu) setOpen(false);
  },[full,menu]);
  useEffect(() => {
    if (!open) return;
    function escape(e: KeyboardEvent) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown",escape);
    return () => document.removeEventListener("keydown",escape);
  },[open]);
  useEffect(() => {
    function reset() { setPosition(null); }
    window.addEventListener("resize",reset);
    return () => window.removeEventListener("resize",reset);
  },[]);
  if (full || menu) return null;
  const side = left ? "left-3 sm:left-6" : "right-3 sm:right-6";
  return open ? (
    <section role="dialog" aria-label="Pip financial assistant"
      className={"fixed z-40 bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-6 flex flex-col bg-surface border border-primary/25 rounded-3xl overflow-hidden shadow-[0_18px_70px_#000a] w-[min(390px,calc(100vw-24px))] h-[min(540px,calc(100dvh-32px))] "+side}>
      <header className="px-3 py-2.5 flex items-center gap-2 shrink-0 border-b border-border bg-gradient-to-r from-cyan-500/10 to-surface">
        <Robot className="w-10"/>
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold">Pip <span className="text-secondary font-normal text-xs">· AI assistant</span></h2>
          <p className="text-primary text-xs font-mono truncate">{ticker}</p>
        </div>
        <button className="p-2 hover:text-primary" title="Move to other side" aria-label="Move to other side" onClick={() => {setPosition(null);setLeft(v=>!v);}}><ArrowLeftRight size={16}/></button>
        <Link href="/dashboard/ai-chat" className="p-2 hover:text-primary" aria-label="Open full chat" title="Open full chat"><Maximize2 size={16}/></Link>
        <button className="p-2 hover:text-primary" aria-label="Close Pip" onClick={close}><X size={20}/></button>
      </header>
      <Chat compact/>
    </section>
  ) : (
    <button ref={launcher} type="button" aria-label="Ask Pip, AI assistant" aria-haspopup="dialog"
      title="Ask Pip · Drag to move"
      style={position ? {left:position.x,top:position.y,right:"auto",bottom:"auto"} : undefined}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        const box = event.currentTarget.getBoundingClientRect();
        moved.current = false;
        drag.current = {x:event.clientX,y:event.clientY,dx:event.clientX-box.left,dy:event.clientY-box.top};
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        if (!moved.current && Math.hypot(event.clientX-start.x,event.clientY-start.y) < 7) return;
        moved.current = true;
        const x = Math.max(6,Math.min(window.innerWidth-event.currentTarget.offsetWidth-6,event.clientX-start.dx));
        const y = Math.max(6,Math.min(window.innerHeight-event.currentTarget.offsetHeight-6,event.clientY-start.dy));
        setLeft(x+event.currentTarget.offsetWidth/2 < window.innerWidth/2);
        setPosition({x,y});
      }}
      onLostPointerCapture={() => {drag.current=null;}}
      className={"pip-launcher touch-none select-none fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-5 z-40 w-16 sm:w-[76px] rounded-2xl focus-visible:outline-primary "+side}
      onClick={event => {
        if (!moved.current || event.detail === 0) setOpen(true);
        moved.current = false;
      }}>
      <span className="pointer-events-none absolute inset-2 rounded-full bg-cyan-400/20 blur-xl"/>
      <Robot className="w-full relative drop-shadow-[0_5px_6px_rgba(0,0,0,.5)]"/>
      <span className="block mx-auto -mt-0.5 w-fit rounded-full bg-[#0d2034] text-cyan-100 border border-cyan-200/25 shadow-md px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap">{busy ? "Thinking…" : "Ask Pip"}</span>
    </button>
  );
}
