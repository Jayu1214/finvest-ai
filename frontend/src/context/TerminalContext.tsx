"use client";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { apiGet, getSeedSnapshot } from "@/lib/api";
import { AlertRule } from "@/types/finvest";

interface TerminalContextType {
  data: any;
  apiStatus: "connecting" | "live" | "fallback";
  lastFetchedAt: string;
  refreshLiveData: () => Promise<void>;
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
  const [data, setData] = useState<any>(() => getSeedSnapshot());
  const [apiStatus, setApiStatus] = useState<"connecting" | "live" | "fallback">("connecting");
  const [lastFetchedAt, setLastFetchedAt] = useState<string>("");
  const inFlightRef = useRef<boolean>(false);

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

  const refreshLiveData = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setApiStatus("connecting");

    try {
      // Warm primary market & analytics cache first so subsequent endpoints return in <50ms
      const overview = await apiGet<any>("/api/overview", 50000);
      const [stocksRes, newsRes, iposRes, mfRes, macroRes, portRes] = await Promise.all([
        apiGet<any>("/api/stocks", 45000),
        apiGet<any>("/api/news", 30000),
        apiGet<any>("/api/ipos", 30000),
        apiGet<any>("/api/mutual-funds", 30000),
        apiGet<any>("/api/macro", 30000),
        apiGet<any>("/api/portfolio", 45000),
      ]);

      const anySuccess = Boolean(overview || stocksRes?.stocks || newsRes?.articles || portRes);
      if (anySuccess) {
        setData((prev: any) => ({
          ...prev,
          meta: {
            ...prev.meta,
            data_mode: "live_runtime",
            source_attribution: overview?.source_attribution || stocksRes?.source_attribution || "LIVE FastAPI Backend",
            as_of_timestamp: overview?.as_of_timestamp || stocksRes?.as_of_timestamp || new Date().toISOString(),
          },
          total_nse_universe: overview?.total_nse_universe || prev.total_nse_universe,
        corporate_actions: overview?.corporate_actions || prev.corporate_actions,
        fii_dii: overview?.fii_dii || prev.fii_dii,
        indices: overview?.indices || prev.indices,
          stocks: stocksRes?.stocks || prev.stocks,
          recommendations: overview?.top_ai_recommendations?.length ? overview.top_ai_recommendations : prev.recommendations,
          news: newsRes?.articles || prev.news,
          ipos: iposRes?.ipos || prev.ipos,
          mutual_funds: mfRes?.funds || prev.mutual_funds,
          macro: macroRes || prev.macro,
          portfolio: portRes || prev.portfolio,
        }));
        setApiStatus("live");
        setLastFetchedAt(new Date().toLocaleTimeString("en-IN", { hour12: true }));
      } else {
        setApiStatus("fallback");
      }
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    refreshLiveData();
    const interval = setInterval(refreshLiveData, 90000);
    return () => clearInterval(interval);
  }, [refreshLiveData]);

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
        apiStatus,
        lastFetchedAt,
        refreshLiveData,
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
