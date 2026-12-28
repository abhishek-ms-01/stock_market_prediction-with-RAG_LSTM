"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LineChart, 
  History,
  BarChart3,
  Workflow, 
  MessageSquare,
  ChevronLeft,
  Zap
} from "lucide-react";
import clsx from "clsx";
import { useState, useEffect } from "react";
import { useAppStore } from "@/store/appStore";

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { ticker, setStocks, mobileMenuOpen, setMobileMenuOpen } = useAppStore();

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/stocks`)
      .then(res => res.json())
      .then(data => {
        setStocks(data);
      })
      .catch(console.error);
  }, [setStocks]);

  const navItems = [
    { name: "Terminal", href: "/dashboard", icon: LineChart },
    { name: "History", href: "/dashboard/history", icon: History },
    { name: "Benchmark", href: "/dashboard/benchmark", icon: BarChart3 },
    { name: "How It Works", href: "/dashboard/how-it-works", icon: Workflow },
    { name: "AI Assistant", href: "/dashboard/ai-chat", icon: MessageSquare },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      
      <div className={clsx(
        "flex flex-col h-full bg-surface border-r border-border transition-all duration-300 fixed lg:relative z-50",
        collapsed ? "w-20" : "w-64",
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        {/* Brand Header */}
        <Link 
          href="/" 
          className="h-16 flex items-center px-5 border-b border-border/80 shrink-0 hover:bg-surface-raised/40 transition-colors group"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(0,242,254,0.35)] group-hover:scale-105 transition-transform">
            <Zap className="w-4 h-4 text-black fill-current" />
          </div>
          {!collapsed && (
            <div className="ml-3 flex flex-col">
              <span className="font-bold text-lg tracking-tight text-foreground flex items-center">
                Alpha<span className="text-primary">Trade</span>
              </span>
              <span className="text-[10px] text-secondary font-mono tracking-wider uppercase -mt-0.5">
                Terminal v2.0
              </span>
            </div>
          )}
        </Link>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5 custom-scrollbar">
          <div className="text-[10px] uppercase font-semibold text-secondary/60 tracking-wider px-3 mb-2">
            {!collapsed && "Platform"}
          </div>

          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link 
                key={item.name} 
                href={item.href}
                className={clsx(
                  "flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-all group relative",
                  isActive 
                    ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_12px_rgba(0,242,254,0.1)]" 
                    : "text-secondary hover:bg-surface-raised hover:text-foreground"
                )}
              >
                <item.icon className={clsx("w-4 h-4 shrink-0 transition-colors", isActive ? "text-primary" : "text-secondary group-hover:text-foreground")} />
                {!collapsed && <span className="ml-3 whitespace-nowrap">{item.name}</span>}
                
                {isActive && (
                  <div className="absolute right-2 w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_8px_rgba(0,242,254,0.8)]" />
                )}
              </Link>
            );
          })}
        </div>

        {/* System Status Footer */}
        {!collapsed && (
          <div className="p-4 border-t border-border/70 m-3 rounded-xl bg-surface-raised/40">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-secondary font-mono">Feed</span>
              <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 "></span>
                NSE / BSE
              </span>
            </div>
            <div className="text-[11px] text-secondary/70 font-mono flex justify-between">
              <span>Active</span>
              <span className="text-foreground font-semibold">{ticker}</span>
            </div>
          </div>
        )}

        {/* Collapse Toggle */}
        <button 
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 rounded-full bg-surface border border-border items-center justify-center text-secondary hover:text-foreground hover:bg-surface-raised transition-colors z-10 shadow-sm"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronLeft className={clsx("w-3.5 h-3.5 transition-transform", collapsed && "rotate-180")} />
        </button>
      </div>
    </>
  );
}
