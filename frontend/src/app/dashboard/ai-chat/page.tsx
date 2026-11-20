"use client";

import { useState, useRef, useEffect } from "react";
import { MessageSquare, Send, Sparkles, User, Bot, CornerDownLeft } from "lucide-react";
import { useAppStore } from "@/store/appStore";

const starterPrompts = [
  "Why did the model predict this target price?",
  "What is the Value at Risk (VaR 95%) and Sharpe ratio?",
  "Summarize breaking news catalysts and sentiment",
  "Explain the Binary Focal Loss used in training"
];

export default function AIChatPage() {
  const { ticker, stockName } = useAppStore();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: `Hello! I am your **AlphaTrade Financial Assistant**. I have real-time market data, technical indicator context, and dense RAG semantic news retrieval indexed for **${stockName || ticker}** (${ticker}). How can I assist your quantitative analysis today?`
    }
  ]);

  useEffect(() => {
    setMessages([
      {
        role: "assistant",
        content: `Hello! I am your **AlphaTrade Financial Assistant**. I have real-time market data, technical indicator context, and dense RAG semantic news retrieval indexed for **${stockName || ticker}** (${ticker}). How can I assist your quantitative analysis today?`
      }
    ]);
  }, [ticker, stockName]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (textToSend?: string) => {
    const userMsg = (textToSend || query).trim();
    if (!userMsg || loading) return;
    
    setMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setQuery("");
    setLoading(true);
    
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/chat?ticker=${ticker}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: userMsg })
      });
      
      if (!res.ok) throw new Error("Chat request failed");
      
      const data = await res.json();
      setMessages(prev => [...prev, {
        role: "assistant", 
        content: data.response || data.reply || "No response received"
      }]);
    } catch (err: any) {
      setMessages(prev => [...prev, {
        role: "assistant", 
        content: `Error: ${err.message}. Please verify the backend connection.`
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-[calc(100vh-125px)] flex flex-col space-y-4 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex justify-between items-center shrink-0">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary" /> AI Financial Assistant
          </h1>
          <p className="text-secondary text-xs mt-0.5 font-mono">
            Semantic Vector RAG + Quant Intelligence for {stockName || ticker}
          </p>
        </div>
      </div>

      {/* Main Chat Container */}
      <div className="glass-card flex-1 flex flex-col overflow-hidden rounded-2xl border border-border">
        
        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-4 custom-scrollbar">
          {messages.map((msg, i) => {
            const isUser = msg.role === 'user';
            return (
              <div 
                key={i} 
                className={`flex gap-3 max-w-3xl ${isUser ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-mono ${
                  isUser ? 'bg-primary text-black font-bold' : 'bg-surface-raised border border-border text-primary'
                }`}>
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>
                
                <div className={`p-4 rounded-xl text-sm leading-relaxed ${
                  isUser 
                    ? 'bg-primary/10 border border-primary/20 text-foreground' 
                    : 'bg-surface-raised/70 border border-border text-foreground/95'
                }`}>
                  <div className="prose prose-invert max-w-none text-xs md:text-sm whitespace-pre-wrap font-sans">
                    {msg.content}
                  </div>
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex gap-3 max-w-xl">
              <div className="w-7 h-7 rounded-lg bg-surface-raised border border-border flex items-center justify-center shrink-0 text-primary">
                <Bot className="w-4 h-4" />
              </div>
              <div className="p-3.5 rounded-xl bg-surface-raised/50 border border-border text-xs text-secondary font-mono flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
                <span>Retrieving context & computing response...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Prompts Ribbon */}
        <div className="px-5 py-2.5 border-t border-border/50 bg-surface/30 flex items-center gap-2 overflow-x-auto custom-scrollbar shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="text-[10px] font-mono uppercase text-secondary/70 shrink-0">Prompts:</span>
          {starterPrompts.map((p, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(p)}
              disabled={loading}
              className="text-[11px] px-2.5 py-1 rounded-md bg-surface-raised hover:bg-primary/10 hover:text-primary border border-border/70 text-secondary whitespace-nowrap transition-colors shrink-0 font-medium"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-3 border-t border-border bg-surface-raised/40 shrink-0">
          <form 
            onSubmit={(e) => { e.preventDefault(); handleSend(); }} 
            className="flex items-center gap-2 bg-surface border border-border rounded-xl px-3 py-1.5 focus-within:border-primary transition-colors"
          >
            <input 
              type="text" 
              placeholder={`Ask about ${stockName || ticker}'s prediction, RSI, VaR, or news...`}
              className="flex-1 bg-transparent border-none outline-none text-xs md:text-sm text-foreground placeholder-secondary/70 py-1.5"
              value={query}
              onChange={e => setQuery(e.target.value)}
              disabled={loading}
            />
            <button 
              type="submit" 
              disabled={!query.trim() || loading}
              className="p-1.5 rounded-lg bg-primary hover:bg-primary/90 text-black disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
