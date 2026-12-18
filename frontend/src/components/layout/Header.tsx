"use client";

import { useAppStore } from "@/store/appStore";
import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, Menu } from "lucide-react";

const periodMap: Record<string, string> = {
  "6M": "6mo",
  "1Y": "1y",
  "2Y": "2y"
};

export function Header() {
  const { ticker, stockName, periodLabel, stocks, setTicker, setPeriod, setMobileMenuOpen } = useAppStore();
  
  const [customSymbol, setCustomSymbol] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchRef = useRef<HTMLDivElement>(null);

  const filteredStocks = Object.keys(stocks).filter(s => 
    s.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (stocks[s] && stocks[s].toLowerCase().includes(searchQuery.toLowerCase()))
  );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customSymbol.trim()) {
      const cleanSym = customSymbol.trim().toUpperCase();
      const newTicker = /\.(NS|BO)$/.test(cleanSym) ? cleanSym : `${cleanSym}.NS`;
      setTicker(newTicker, cleanSym.replace(".NS", ""));
      setCustomSymbol("");
    }
  };

  return (
    <header className="px-5 md:px-8 py-3.5 bg-surface/70 backdrop-blur-md border-b border-border sticky top-0 z-20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      {/* Stock Title & Identity */}
      <div className="flex items-center gap-3 w-full md:w-auto">
        <button 
          onClick={() => setMobileMenuOpen(true)}
          className="lg:hidden p-1.5 -ml-1 rounded-lg text-secondary hover:text-foreground hover:bg-surface-raised transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl md:text-2xl font-bold text-foreground tracking-tight leading-none">
                {stockName || ticker.replace(".NS", "")}
              </h1>
              <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-surface-raised border border-border text-primary">
                {ticker}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                {ticker.endsWith(".BO") ? "BSE" : "NSE"} Equity
              </span>
              <span className="text-secondary/40 text-xs">·</span>
              <span className="text-xs text-secondary font-mono">
                RAG-LSTM Hybrid Engine
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Control Strip */}
      <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
        {/* Stock Selector Popover */}
        <div className="relative" ref={searchRef}>
          <button 
            onClick={() => setSearchOpen(!searchOpen)}
            className="flex items-center gap-2 bg-surface-raised hover:bg-surface-raised/80 border border-border px-3 py-1.5 rounded-lg text-xs font-medium text-foreground transition-colors shadow-sm"
          >
            <Search className="w-3.5 h-3.5 text-primary" />
            <span className="truncate max-w-[120px]">{stockName || "Search Equities"}</span>
            <ChevronDown className="w-3.5 h-3.5 text-secondary" />
          </button>
          
          {searchOpen && (
            <div className="absolute right-0 z-50 mt-1.5 w-64 bg-surface border border-border rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="p-2.5 border-b border-border flex items-center gap-2 bg-surface-raised/50">
                <Search className="w-4 h-4 text-primary shrink-0" />
                <input 
                  type="text" 
                  autoFocus
                  className="bg-transparent border-none outline-none text-xs text-foreground w-full placeholder-secondary"
                  placeholder="Search 54 NSE stocks..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="max-h-56 overflow-y-auto custom-scrollbar p-1">
                {filteredStocks.length > 0 ? filteredStocks.map(s => (
                  <button 
                    key={s}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-foreground hover:bg-primary/10 hover:text-primary transition-colors flex justify-between items-center"
                    onClick={() => {
                      setTicker(stocks[s], s);
                      setSearchOpen(false);
                      setSearchQuery("");
                    }}
                  >
                    <span className="font-medium truncate">{s}</span>
                    <span className="text-[10px] font-mono text-secondary ml-2">{stocks[s].replace(".NS", "")}</span>
                  </button>
                )) : (
                  <div className="px-3 py-4 text-xs text-secondary text-center">No equities found</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Quick Custom Ticker Input */}
        <form onSubmit={handleCustomSubmit} className="relative">
          <input 
            type="text"
            placeholder="Custom (e.g. SBIN)"
            className="w-32 bg-surface-raised border border-border rounded-lg px-2.5 py-1.5 text-xs text-foreground focus:border-primary outline-none transition-colors placeholder-secondary/70 font-mono uppercase"
            value={customSymbol}
            onChange={e => setCustomSymbol(e.target.value)}
          />
        </form>

        {/* Timeframe Segmented Control */}
        <div className="flex bg-surface-raised p-0.5 rounded-lg border border-border">
          {Object.entries(periodMap).map(([label, val]) => (
            <button
              key={label}
              onClick={() => setPeriod(val, label)}
              className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-all ${
                periodLabel === label 
                  ? "bg-primary text-black font-semibold shadow-sm" 
                  : "text-secondary hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
