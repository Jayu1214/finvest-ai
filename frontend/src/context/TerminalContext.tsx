"use client";
import React, { createContext, useContext, useState } from "react";
import { getSeedSnapshot } from "@/lib/api";
import { AlertRule } from "@/types/finvest";

interface TerminalContextType {
  data: any;
  dark: boolean;
  setDark: (v: boolean) => void;
  selectedSymbol: string;
  setSelectedSymbol: (s: string) => void;
  watchlist: string[];
  addToWatchlist: (s: string) => void;
  removeFromWatchlist: (s: string) => void;
  alerts: AlertRule[];
  addAlert: (rule: Omit<AlertRule, "id" | "active">) => void;
  geminiKey: string;
  setGeminiKey: (k: string) => void;
}

const TerminalContext = createContext<TerminalContextType | null>(null);

export function TerminalProvider({ children }: { children: React.ReactNode }) {
  const data = getSeedSnapshot();
  const [dark, setDark] = useState<boolean>(true);
  const [selectedSymbol, setSelectedSymbol] = useState<string>("RELIANCE");
  const [watchlist, setWatchlist] = useState<string[]>(["RELIANCE", "ICICIBANK", "HCLTECH", "LT", "BHARTIARTL", "SUNPHARMA"]);
  const [geminiKey, setGeminiKey] = useState<string>("");
  const [alerts, setAlerts] = useState<AlertRule[]>([
    { id: 1, symbol: "HDFCBANK", type: "Price Target", condition: "Crosses ₹1,800 resistance", channel: "In-App + Email", active: true },
    { id: 2, symbol: "BAJFINANCE", type: "RSI Threshold", condition: "RSI(14) drops below 35 oversold zone", channel: "In-App", active: true },
    { id: 3, symbol: "RELIANCE", type: "Volume Breakout", condition: "Daily volume > 1.5x 20-day average", channel: "In-App + Email", active: true },
    { id: 4, symbol: "NIFTY 50", type: "Index Support", condition: "Tests 25,500 institutional support", channel: "In-App", active: true },
  ]);

  const addToWatchlist = (s: string) => {
    if (!watchlist.includes(s)) setWatchlist([s, ...watchlist]);
  };
  const removeFromWatchlist = (s: string) => {
    setWatchlist(watchlist.filter((x) => x !== s));
  };
  const addAlert = (rule: Omit<AlertRule, "id" | "active">) => {
    setAlerts([{ ...rule, id: Date.now(), active: true }, ...alerts]);
  };

  return (
    <TerminalContext.Provider
      value={{
        data,
        dark,
        setDark,
        selectedSymbol,
        setSelectedSymbol,
        watchlist,
        addToWatchlist,
        removeFromWatchlist,
        alerts,
        addAlert,
        geminiKey,
        setGeminiKey,
      }}
    >
      <div className={dark ? "min-h-screen bg-[#06090F] text-slate-100" : "min-h-screen bg-slate-100 text-slate-900"}>
        {children}
      </div>
    </TerminalContext.Provider>
  );
}

export function useTerminal() {
  const ctx = useContext(TerminalContext);
  if (!ctx) throw new Error("useTerminal must be used inside TerminalProvider");
  return ctx;
}
