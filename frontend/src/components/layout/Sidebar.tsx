"use client";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTerminal } from "@/context/TerminalContext";
import { NavRouteItem } from "@/types/finvest";

export const NAV_ROUTES: NavRouteItem[] = [
  { num: "01", label: "Overview Dashboard", href: "/" },
  { num: "02", label: "Stock Screener", href: "/screener" },
  { num: "03", label: "AI Recommendations", href: "/recommendations" },
  { num: "04", label: "Stock Analysis", href: "/stocks/RELIANCE" },
  { num: "05", label: "Price Predictions", href: "/predictions" },
  { num: "06", label: "Technical Analysis", href: "/technical" },
  { num: "07", label: "Fundamental Analysis", href: "/fundamental" },
  { num: "08", label: "Market Intelligence", href: "/market-intelligence" },
  { num: "09", label: "News & Sentiment", href: "/news" },
  { num: "10", label: "IPO Analysis", href: "/ipos" },
  { num: "11", label: "Mutual Funds & SIP", href: "/mutual-funds" },
  { num: "12", label: "Portfolio Management", href: "/portfolio" },
  { num: "13", label: "Watchlist", href: "/watchlist" },
  { num: "14", label: "Risk Analysis", href: "/risk" },
  { num: "15", label: "Backtesting Lab", href: "/backtesting" },
  { num: "16", label: "Economic Indicators", href: "/macro" },
  { num: "17", label: "AI Financial Assistant", href: "/assistant" },
  { num: "18", label: "Alerts & Notifications", href: "/alerts" },
  { num: "19", label: "Reports & Analytics", href: "/reports" },
  { num: "20", label: "Settings", href: "/settings" },
];

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { dark, data } = useTerminal();

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-64 transform transition-transform duration-200 lg:static lg:translate-x-0 border-r flex flex-col shrink-0 ${
        open ? "translate-x-0" : "-translate-x-full"
      } ${dark ? "bg-[#090D16] border-slate-800/90" : "bg-white border-slate-200"}`}
    >
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
        <Link href="/" className="block">
          <div className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
            FINVEST AI
          </div>
          <div className="text-[10px] uppercase tracking-widest text-slate-400">
            NSE & BSE Enterprise v2
          </div>
        </Link>
        <button onClick={onClose} className="lg:hidden text-xs text-slate-400">✕</button>
      </div>

      <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
        {NAV_ROUTES.map((item) => {
          const isStockRoute = item.href.startsWith("/stocks/") && pathname?.startsWith("/stocks/");
          const active = pathname === item.href || isStockRoute;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                active
                  ? "bg-blue-600/20 text-blue-300 border border-blue-500/40"
                  : dark
                  ? "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span className="font-mono text-[10px] opacity-60 w-4">{item.num}</span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800/80 text-[10px] text-slate-400 space-y-1">
        <div className="font-semibold text-amber-300">● DEV SAMPLE SNAPSHOT ({data.meta?.universe_count || 30} NSE Stocks)</div>
        <div>As of: {data.meta?.as_of_timestamp}</div>
        <div>Research tool only • Not SEBI advice</div>
      </div>
    </aside>
  );
}
