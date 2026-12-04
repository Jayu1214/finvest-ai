"use client";
import React, { useMemo, useState } from "react";
import { useTerminal } from "@/context/TerminalContext";
import { EquityCurveChart } from "@/components/charts/EquityCurveChart";
import { formatINR, formatPct } from "@/lib/api";

export default function BacktestingPage() {
  const { data, dark } = useTerminal();
  const [symbol, setSymbol] = useState("RELIANCE");
  const [strategy, setStrategy] = useState("SMA_CROSSOVER");
  const [capital, setCapital] = useState(500000);
  const [sl, setSl] = useState(4.0);
  const [tp, setTp] = useState(9.0);
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  const result = useMemo(() => {
    const bundle = data.stock_bundles?.[symbol];
    const series = bundle?.technical?.series || [];
    if (series.length < 15) return data.sample_backtest;

    let cash = capital;
    let shares = 0;
    let entry = 0;
    const trades: any[] = [];
    const curve: any[] = [];
    const bhShares = capital / series[0].close;

    for (let i = 1; i < series.length; i++) {
      const c = series[i];
      const p = series[i - 1];
      let buy = false;
      let sell = false;
      if (strategy === "SMA_CROSSOVER") {
        buy = c.ema_20 > c.ema_50 && p.ema_20 <= p.ema_50;
        sell = c.ema_20 < c.ema_50 && p.ema_20 >= p.ema_50;
      } else if (strategy === "RSI_MEAN_REVERSION") {
        buy = c.rsi_14 < 40;
        sell = c.rsi_14 > 65;
      } else {
        buy = c.macd > c.macd_signal && p.macd <= p.macd_signal;
        sell = c.macd < c.macd_signal && p.macd >= p.macd_signal;
      }

      if (shares > 0) {
        const ret = ((c.close - entry) / entry) * 100;
        if (ret <= -sl || ret >= tp || sell) {
          const exitP = c.close * 0.9982;
          cash += shares * exitP;
          trades.push({ date: c.ts, entry, exit: exitP, pnl: (exitP - entry) * shares });
          shares = 0;
        }
      } else if (buy && cash > c.close * 2) {
        entry = c.close * 1.0018;
        shares = Math.floor((cash * 0.98) / entry);
        cash -= shares * entry;
      }
      curve.push({ date: c.ts, strategy_equity: cash + shares * c.close, benchmark_equity: bhShares * c.close });
    }
    const finalEq = curve[curve.length - 1]?.strategy_equity || capital;
    const bhEq = curve[curve.length - 1]?.benchmark_equity || capital;
    const wins = trades.filter((t) => t.pnl > 0).length;
    return {
      final_equity: finalEq,
      total_return_pct: ((finalEq - capital) / capital) * 100,
      benchmark_return_pct: ((bhEq - capital) / capital) * 100,
      total_trades: trades.length,
      win_rate_pct: trades.length ? (wins / trades.length) * 100 : 0,
      equity_curve: curve,
    };
  }, [data, symbol, strategy, capital, sl, tp]);

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-5 ${card}`}>
        <h2 className="text-lg font-bold mb-3">Quantitative Strategy Backtesting Lab (Cost & Slippage Adjusted)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="text-slate-400">Security</label>
            <select value={symbol} onChange={(e) => setSymbol(e.target.value)} className="w-full mt-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2">
              {(data.stocks || []).map((s: any) => <option key={s.symbol} value={s.symbol}>{s.symbol}</option>)}
            </select>
          </div>
          <div>
            <label className="text-slate-400">Strategy Rule</label>
            <select value={strategy} onChange={(e) => setStrategy(e.target.value)} className="w-full mt-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2">
              <option value="SMA_CROSSOVER">EMA 20/50 Crossover</option>
              <option value="RSI_MEAN_REVERSION">RSI(14) Mean Reversion</option>
              <option value="MACD_MOMENTUM">MACD Signal Momentum</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400">Capital: {formatINR(capital, 0)}</label>
            <input type="range" min={100000} max={2000000} step={100000} value={capital} onChange={(e) => setCapital(Number(e.target.value))} className="w-full mt-2" />
          </div>
          <div>
            <label className="text-slate-400">Stop-Loss: {sl}%</label>
            <input type="range" min={1.5} max={10} step={0.5} value={sl} onChange={(e) => setSl(Number(e.target.value))} className="w-full mt-2" />
          </div>
          <div>
            <label className="text-slate-400">Take-Profit: {tp}%</label>
            <input type="range" min={3} max={20} step={1} value={tp} onChange={(e) => setTp(Number(e.target.value))} className="w-full mt-2" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 font-mono text-xs">
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="font-sans text-slate-400">Final Strategy Equity</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">{formatINR(result.final_equity)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="font-sans text-slate-400">Strategy vs Buy & Hold</div>
          <div className="text-base font-bold mt-1">{formatPct(result.total_return_pct)} vs {formatPct(result.benchmark_return_pct)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="font-sans text-slate-400">Completed Trades</div>
          <div className="text-xl font-bold text-blue-400 mt-1">{result.total_trades}</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="font-sans text-slate-400">Win Rate (Net of 18 bps)</div>
          <div className="text-xl font-bold text-violet-400 mt-1">{result.win_rate_pct.toFixed(1)}%</div>
        </div>
      </div>

      <div className={`rounded-xl border p-5 ${card}`}>
        <div className="flex justify-between text-xs mb-2">
          <span className="font-semibold">Strategy Equity Curve (Emerald) vs Buy & Hold Benchmark (Slate Dashed)</span>
          <span className="text-slate-400">Includes 10 bps Brokerage/STT + 8 bps Slippage</span>
        </div>
        <EquityCurveChart curve={result.equity_curve} dark={dark} />
      </div>
    </div>
  );
}
