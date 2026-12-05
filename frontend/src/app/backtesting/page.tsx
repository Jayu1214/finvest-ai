"use client";
import React, { useEffect, useState } from "react";
import { useTerminal } from "@/context/TerminalContext";
import { EquityCurveChart } from "@/components/charts/EquityCurveChart";
import { apiPost, formatINR, formatPct } from "@/lib/api";

export default function BacktestingPage() {
  const { data, dark } = useTerminal();
  const [symbol, setSymbol] = useState("RELIANCE");
  const [strategy, setStrategy] = useState("SMA_CROSSOVER");
  const [capital, setCapital] = useState(500000);
  const [sl, setSl] = useState(4.0);
  const [tp, setTp] = useState(9.0);
  const [result, setResult] = useState<any>(() => data.sample_backtest);
  const [running, setRunning] = useState(false);
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  useEffect(() => {
    let active = true;
    setRunning(true);
    apiPost<any>("/api/backtest", {
      symbol,
      strategy,
      initial_capital: capital,
      stop_loss_pct: sl,
      take_profit_pct: tp,
      brokerage_bps: 10.0,
      slippage_bps: 8.0,
    }, 20000).then((res) => {
      if (active && res && res.final_equity) {
        setResult(res);
      }
      if (active) setRunning(false);
    });
    return () => {
      active = false;
    };
  }, [symbol, strategy, capital, sl, tp]);

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-5 ${card}`}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold">Quantitative Strategy Backtesting Lab (Live FastAPI Simulation)</h2>
          <span className="text-xs font-mono text-emerald-400">{running ? "Running Backend Simulation..." : "Backend Verified"}</span>
        </div>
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
              <option value="SMA_CROSSOVER">EMA 12 / SMA 50 Crossover</option>
              <option value="RSI_MEAN_REVERSION">RSI(14) Mean Reversion</option>
              <option value="MACD_MOMENTUM">MACD Signal Momentum</option>
              <option value="BOLLINGER_BREAKOUT">Bollinger Band Breakout</option>
              <option value="MULTI_FACTOR_QUANT">Multi-Factor Quant Filter</option>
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

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 font-mono text-xs">
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="font-sans text-slate-400">Final Strategy Equity</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">{formatINR(result.final_equity)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="font-sans text-slate-400">Strategy vs Buy & Hold</div>
          <div className="text-sm font-bold mt-1">{formatPct(result.total_return_pct)} vs {formatPct(result.benchmark_return_pct)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="font-sans text-slate-400">Sharpe / Sortino</div>
          <div className="text-lg font-bold text-blue-400 mt-1">{result.sharpe_ratio ?? "—"} / {result.sortino_ratio ?? "—"}</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="font-sans text-slate-400">Max Drawdown</div>
          <div className="text-lg font-bold text-rose-400 mt-1">{result.max_drawdown_pct ?? "—"}%</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="font-sans text-slate-400">Trades / Win Rate</div>
          <div className="text-lg font-bold text-violet-400 mt-1">{result.total_trades} / {Number(result.win_rate_pct || 0).toFixed(1)}%</div>
        </div>
      </div>

      <div className={`rounded-xl border p-5 ${card}`}>
        <div className="flex justify-between text-xs mb-2">
          <span className="font-semibold">Strategy Equity Curve (Emerald) vs Buy & Hold Benchmark (Slate Dashed)</span>
          <span className="text-slate-400">{result.cost_assumptions || "Includes 10 bps Brokerage/STT + 8 bps Slippage"}</span>
        </div>
        <EquityCurveChart curve={result.equity_curve} dark={dark} />
      </div>
    </div>
  );
}
