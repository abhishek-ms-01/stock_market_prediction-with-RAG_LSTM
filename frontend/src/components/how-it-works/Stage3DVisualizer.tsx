"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp,
  Newspaper,
  Sparkles,
  Brain,
  ShieldCheck,
  ArrowRight,
  Clock,
  CheckCircle2,
  BarChart3,
  Zap,
} from "lucide-react";

interface Stage3DVisualizerProps {
  step: number;
  stockLabel: string;
}

export function Stage3DVisualizer({ step, stockLabel }: Stage3DVisualizerProps) {
  const [tilt, setTilt] = useState({ rotateX: 4, rotateY: -6 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: -y * 12,
      rotateY: x * 14,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 4, rotateY: -6 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full h-[380px] sm:h-[420px] rounded-2xl bg-gradient-to-br from-[#0D1322] via-[#10182C] to-[#090D18] border border-white/10 overflow-hidden flex items-center justify-center p-4 sm:p-6 select-none"
      style={{ perspective: "1200px" }}
    >
      {/* Subtle 3D Grid Floor */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(0,242,254,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,242,254,0.18) 1px, transparent 1px)",
          backgroundSize: "36px 36px",
          transform: "rotateX(60deg) translateY(110px) scale(1.4)",
          transformOrigin: "center bottom",
        }}
      />

      {/* Ambient Glow */}
      <motion.div
        key={`glow-${step}`}
        initial={{ opacity: 0.2, scale: 0.85 }}
        animate={{ opacity: 0.45, scale: 1.05 }}
        transition={{ duration: 0.8 }}
        className="absolute w-72 h-72 rounded-full blur-3xl pointer-events-none"
        style={{
          background:
            step === 2
              ? "radial-gradient(circle, rgba(250,204,21,0.22), transparent 70%)"
              : step === 4
              ? "radial-gradient(circle, rgba(168,85,247,0.28), transparent 70%)"
              : step === 5
              ? "radial-gradient(circle, rgba(0,230,118,0.25), transparent 70%)"
              : "radial-gradient(circle, rgba(0,242,254,0.25), transparent 70%)",
        }}
      />

      {/* 3D Interactive Stage Container */}
      <motion.div
        animate={{
          rotateX: tilt.rotateX,
          rotateY: tilt.rotateY,
        }}
        transition={{ type: "spring", stiffness: 120, damping: 18 }}
        style={{ transformStyle: "preserve-3d" }}
        className="relative w-full h-full flex items-center justify-center"
      >
        <AnimatePresence mode="wait">
          {step === 1 && <Scene1GatherClues key="scene-1" stockLabel={stockLabel} />}
          {step === 2 && <Scene2ReadMood key="scene-2" stockLabel={stockLabel} />}
          {step === 3 && <Scene3MemoryWindow key="scene-3" />}
          {step === 4 && <Scene4AIBrain key="scene-4" />}
          {step === 5 && <Scene5SafetyAnswer key="scene-5" stockLabel={stockLabel} />}
        </AnimatePresence>
      </motion.div>

      {/* Subtle 3D hint badge */}
      <div className="absolute bottom-3 right-3 text-[10px] font-mono text-secondary/60 bg-black/40 px-2.5 py-1 rounded-full border border-white/5 pointer-events-none">
        Move cursor to tilt 3D view
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* STEP 1: Gathering Price + News Clues                                       */
/* -------------------------------------------------------------------------- */
function Scene1GatherClues({ stockLabel }: { stockLabel: string }) {
  const bars = [38, 52, 46, 68, 60, 82, 76, 94];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, z: -40 }}
      animate={{ opacity: 1, scale: 1, z: 0 }}
      exit={{ opacity: 0, scale: 0.9, z: -40 }}
      transition={{ duration: 0.45 }}
      style={{ transformStyle: "preserve-3d" }}
      className="w-full max-w-lg flex flex-col items-center gap-5"
    >
      <div className="grid grid-cols-2 gap-4 w-full" style={{ transformStyle: "preserve-3d" }}>
        {/* 3D Price Card */}
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          style={{ transform: "translateZ(30px) rotateY(8deg)" }}
          className="p-4 rounded-xl bg-surface/90 border border-primary/30 shadow-[0_15px_35px_rgba(0,242,254,0.12)] backdrop-blur-md"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-primary mb-3">
            <BarChart3 className="w-4 h-4" />
            <span>1. Live Prices</span>
          </div>
          <div className="flex items-end gap-1.5 h-20 px-1">
            {bars.map((h, i) => (
              <motion.div
                key={i}
                initial={{ height: 0 }}
                animate={{ height: `${h}%` }}
                transition={{ delay: i * 0.08, duration: 0.5 }}
                className={`flex-1 rounded-t ${
                  i % 3 === 2 ? "bg-rose-400/80" : "bg-emerald-400/90"
                }`}
              />
            ))}
          </div>
          <div className="mt-2 text-[11px] text-secondary truncate">
            {stockLabel} daily & live ticks
          </div>
        </motion.div>

        {/* 3D News Card */}
        <motion.div
          animate={{ y: [0, 6, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          style={{ transform: "translateZ(30px) rotateY(-8deg)" }}
          className="p-4 rounded-xl bg-surface/90 border border-amber-400/30 shadow-[0_15px_35px_rgba(251,191,36,0.1)] backdrop-blur-md flex flex-col justify-between"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 mb-2">
            <Newspaper className="w-4 h-4" />
            <span>2. Breaking News</span>
          </div>
          <div className="space-y-2">
            {[
              `${stockLabel} wins new order`,
              "Quarterly profit beats forecast",
              "Market sector rallies today",
            ].map((headline, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 + idx * 0.2 }}
                className="text-[11px] bg-white/5 border border-white/10 rounded-md px-2 py-1.5 text-foreground/90 truncate"
              >
                {headline}
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Animated Merging Arrows into Data Hub */}
      <div className="relative flex items-center justify-center w-full pt-1" style={{ transform: "translateZ(50px)" }}>
        <motion.div
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="px-5 py-2.5 rounded-full bg-primary/15 border border-primary/50 text-primary text-xs font-semibold flex items-center gap-2 shadow-[0_0_25px_rgba(0,242,254,0.3)]"
        >
          <Zap className="w-4 h-4 animate-pulse" />
          <span>Combined into One Clean Snapshot</span>
        </motion.div>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* STEP 2: AI Reads News Mood & Fades Old News                                */
/* -------------------------------------------------------------------------- */
function Scene2ReadMood({ stockLabel }: { stockLabel: string }) {
  const articles = [
    {
      text: `${stockLabel} reports strong revenue growth`,
      age: "1 hour ago",
      mood: "Positive (+0.85)",
      color: "border-emerald-400/50 bg-emerald-500/10 text-emerald-300",
      opacity: 1,
      scale: 1,
    },
    {
      text: "Sector demand steady ahead of results",
      age: "5 hours ago",
      mood: "Neutral (+0.10)",
      color: "border-cyan-400/40 bg-cyan-500/10 text-cyan-300",
      opacity: 0.9,
      scale: 0.97,
    },
    {
      text: "Old market rumor from 2 days ago",
      age: "48 hours ago (Faded out)",
      mood: "Ignored (0.02)",
      color: "border-white/10 bg-white/5 text-secondary",
      opacity: 0.45,
      scale: 0.92,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, rotateY: -15 }}
      animate={{ opacity: 1, rotateY: 0 }}
      exit={{ opacity: 0, rotateY: 15 }}
      transition={{ duration: 0.45 }}
      style={{ transformStyle: "preserve-3d" }}
      className="w-full max-w-md space-y-3"
    >
      <div className="flex items-center justify-between text-xs text-secondary px-1 mb-1">
        <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
          <Sparkles className="w-4 h-4" /> AI News Mood Scanner
        </span>
        <span className="flex items-center gap-1 text-[11px]">
          <Clock className="w-3.5 h-3.5" /> Newer = Stronger Weight
        </span>
      </div>

      {articles.map((item, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0, x: -24, translateZ: 0 }}
          animate={{
            opacity: item.opacity,
            x: 0,
            scale: item.scale,
          }}
          transition={{ delay: idx * 0.18, duration: 0.45 }}
          style={{ transform: `translateZ(${(3 - idx) * 18}px)` }}
          className={`p-3.5 rounded-xl border backdrop-blur-md flex items-center justify-between gap-3 shadow-lg ${item.color}`}
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-foreground truncate">{item.text}</div>
            <div className="text-[10px] text-secondary mt-0.5">{item.age}</div>
          </div>
          <span className="shrink-0 text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-black/40 border border-white/10">
            {item.mood}
          </span>
        </motion.div>
      ))}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* STEP 3: 5-Day Pattern Window (Stacked 3D Layers)                           */
/* -------------------------------------------------------------------------- */
function Scene3MemoryWindow() {
  const days = [
    { day: "Day 1 (4 days ago)", trend: "+0.4%", vol: "Normal", mood: "Calm" },
    { day: "Day 2 (3 days ago)", trend: "-0.2%", vol: "Low", mood: "Neutral" },
    { day: "Day 3 (2 days ago)", trend: "+1.1%", vol: "Rising", mood: "Positive" },
    { day: "Day 4 (Yesterday)", trend: "+0.8%", vol: "High", mood: "Positive" },
    { day: "Day 5 (Today)", trend: "+1.5%", vol: "Surge", mood: "Bullish" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ duration: 0.45 }}
      style={{ transformStyle: "preserve-3d" }}
      className="w-full max-w-md flex flex-col items-center"
    >
      <div className="text-xs font-semibold text-primary mb-3 flex items-center gap-2">
        <span>5-Day Rolling Memory Stack</span>
      </div>

      <div className="w-full space-y-2" style={{ transformStyle: "preserve-3d" }}>
        {days.map((d, idx) => {
          const isToday = idx === days.length - 1;
          return (
            <motion.div
              key={d.day}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.12 }}
              style={{
                transform: `translateZ(${(idx + 1) * 10}px)`,
              }}
              className={`px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs backdrop-blur-md transition-all ${
                isToday
                  ? "bg-primary/15 border-primary text-foreground shadow-[0_0_20px_rgba(0,242,254,0.22)]"
                  : "bg-surface/80 border-white/10 text-secondary"
              }`}
            >
              <span className="font-medium text-foreground">{d.day}</span>
              <div className="flex items-center gap-3 font-mono text-[11px]">
                <span className={d.trend.startsWith("+") ? "text-emerald-400" : "text-rose-400"}>
                  {d.trend}
                </span>
                <span className="px-2 py-0.5 rounded bg-black/30 border border-white/10">
                  {d.vol}
                </span>
                <span className="hidden sm:inline text-primary/90">{d.mood}</span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* STEP 4: The 3D AI Brain (LSTM Neural Network)                              */
/* -------------------------------------------------------------------------- */
function Scene4AIBrain() {
  const inputNodes = ["Price Speed", "Volume", "News Mood", "Trend"];
  const hiddenNodes = [0, 1, 2, 3, 4];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.45 }}
      style={{ transformStyle: "preserve-3d" }}
      className="w-full max-w-lg flex items-center justify-between gap-2 sm:gap-4 px-2"
    >
      {/* Layer 1: Inputs */}
      <div className="space-y-2.5" style={{ transform: "translateZ(20px)" }}>
        <div className="text-[10px] font-mono uppercase text-secondary text-center mb-1">
          Clues In
        </div>
        {inputNodes.map((label, i) => (
          <motion.div
            key={label}
            animate={{ borderColor: ["rgba(0,242,254,0.25)", "rgba(0,242,254,0.7)", "rgba(0,242,254,0.25)"] }}
            transition={{ duration: 2, delay: i * 0.25, repeat: Infinity }}
            className="px-2.5 py-1.5 rounded-lg bg-surface/90 border text-[11px] font-medium text-foreground text-center shadow-md"
          >
            {label}
          </motion.div>
        ))}
      </div>

      {/* Animated Signal Flow */}
      <div className="flex-1 flex flex-col items-center justify-center relative h-44">
        <motion.div
          animate={{ x: [-25, 25, -25], opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          className="w-12 h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent rounded-full"
        />
      </div>

      {/* Layer 2: 3D Brain Core */}
      <motion.div
        animate={{
          rotateY: [0, 10, 0, -10, 0],
          boxShadow: [
            "0 0 25px rgba(168,85,247,0.25)",
            "0 0 45px rgba(0,242,254,0.45)",
            "0 0 25px rgba(168,85,247,0.25)",
          ],
        }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        style={{ transform: "translateZ(50px)" }}
        className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-purple-500/20 to-primary/20 border border-purple-400/50 flex flex-col items-center gap-2 backdrop-blur-xl"
      >
        <Brain className="w-9 h-9 text-primary" />
        <div className="text-xs font-bold text-foreground">AI Brain</div>
        <div className="flex gap-1.5 mt-1">
          {hiddenNodes.map((n) => (
            <motion.span
              key={n}
              animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1.4, delay: n * 0.2, repeat: Infinity }}
              className="w-2 h-2 rounded-full bg-primary"
            />
          ))}
        </div>
        <div className="text-[10px] font-mono text-secondary">64 Memory Units</div>
      </motion.div>

      {/* Animated Signal Flow */}
      <div className="flex-1 flex flex-col items-center justify-center relative h-44">
        <motion.div
          animate={{ x: [-25, 25, -25], opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1.6, delay: 0.4, repeat: Infinity, ease: "easeInOut" }}
          className="w-12 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent rounded-full"
        />
      </div>

      {/* Layer 3: Output Score */}
      <motion.div
        initial={{ scale: 0.85 }}
        animate={{ scale: 1 }}
        style={{ transform: "translateZ(35px)" }}
        className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-center shadow-[0_0_25px_rgba(0,230,118,0.25)]"
      >
        <div className="text-[10px] font-mono uppercase text-emerald-300">Direction</div>
        <div className="text-xl font-bold text-emerald-400 flex items-center justify-center gap-1 mt-1">
          <TrendingUp className="w-5 h-5" /> UP
        </div>
        <div className="text-xs font-mono text-foreground mt-1">74% Score</div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* STEP 5: Safety Check & Final Answer                                        */
/* -------------------------------------------------------------------------- */
function Scene5SafetyAnswer({ stockLabel }: { stockLabel: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.45 }}
      style={{ transformStyle: "preserve-3d" }}
      className="w-full max-w-md space-y-4"
    >
      {/* 3D Final Result Card */}
      <motion.div
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        style={{ transform: "translateZ(40px)" }}
        className="p-5 rounded-2xl bg-surface/95 border border-emerald-400/40 shadow-[0_20px_45px_rgba(0,230,118,0.18)] backdrop-blur-xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[11px] font-mono text-secondary uppercase">Final Prediction</div>
            <div className="text-lg font-bold text-foreground">{stockLabel}</div>
          </div>
          <motion.div
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-400 font-bold text-sm flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" /> BUY SIGNAL
          </motion.div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
            <div className="text-[10px] text-secondary">Current</div>
            <div className="text-sm font-mono font-bold text-foreground mt-0.5">₹2,850</div>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30">
            <div className="text-[10px] text-emerald-300">Target</div>
            <div className="text-sm font-mono font-bold text-emerald-400 mt-0.5 flex items-center justify-center gap-1">
              ₹2,910 <ArrowRight className="w-3 h-3" />
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
            <div className="text-[10px] text-secondary">Risk Shield</div>
            <div className="text-sm font-mono font-bold text-cyan-300 mt-0.5 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Low
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
