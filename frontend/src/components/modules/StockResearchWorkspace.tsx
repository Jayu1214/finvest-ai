"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTerminal } from "@/context/TerminalContext";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { ForecastConeChart } from "@/components/charts/ForecastConeChart";
import { apiGet, formatINR, formatPct } from "@/lib/api";

export function StockResearchWorkspace({
  symbolOverride,
  mode = "full",
}: {
  symbolOverride?: string;
  mode?: "full" | "technical" | "fundamental" | "predictions";
}) {
  const { data, dark, selectedSymbol, setSelectedSymbol, addToWatchlist } = useTerminal();
  const router = useRouter();
  const activeSym = (symbolOverride || selectedSymbol || "RELIANCE").toUpperCase();
  const [timeframe, setTimeframe] = useState("1D");
  const [horizon, setHorizon] = useState("30d");
  const [wacc, setWacc] = useState(11.5);
  const [termGrowth, setTermGrowth] = useState(5.0);
  const [liveDetail, setLiveDetail] = useState<any>(null);
  const [liveForecast, setLiveForecast] = useState<any>(null);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    let active = true;
    setFetching(true);
    apiGet<any>(`/api/stocks/${activeSym}?timeframe=${timeframe}`, 20000).then((res) => {
      if (active && res && res.stock) {
        setLiveDetail(res);
      }
      if (active) setFetching(false);
    });
    return () => {
      active = false;
    };
  }, [activeSym, timeframe]);

  useEffect(() => {
    let active = true;
    apiGet<any>(`/api/predictions/${activeSym}?horizon=${horizon}`, 20000).then((res) => {
      if (active && res && res.predicted_central) {
        setLiveForecast(res);
      }
    });
    return () => {
      active = false;
    };
  }, [activeSym, horizon]);

  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const fallbackBundle = data.stock_bundles?.[activeSym] || Object.values(data.stock_bundles || {})[0];
  const stock = liveDetail?.stock || fallbackBundle.stock;
  const tech = liveDetail?.technical || fallbackBundle.technical;
  const fund = liveDetail?.fundamental || fallbackBundle.fundamental;
  const rec = liveDetail?.recommendation || fallbackBundle.recommendation;
  const forecast = liveForecast || liveDetail?.forecast_30d || fallbackBundle.forecasts?.[horizon] || fallbackBundle.forecasts?.["30d"];

  const simDCF = useMemo(() => {
    const base = fund.dcf_intrinsic_value || stock.last_price;
    const adj = base * ((11.5 / Math.max(wacc, 6)) * (1 + (termGrowth - 5.0) * 0.08));
    return Math.round(adj * 100) / 100;
  }, [fund, stock, wacc, termGrowth]);

  const handleSymbolChange = (newSym: string) => {
    setSelectedSymbol(newSym);
    setLiveDetail(null);
    setLiveForecast(null);
    if (symbolOverride) {
      router.push(`/stocks/${newSym}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4 ${card}`}>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={activeSym}
              onChange={(e) => handleSymbolChange(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-base font-bold text-blue-400"
            >
              {(data.stocks || []).map((s: any) => (
                <option key={s.symbol} value={s.symbol}>{s.symbol} — {s.name}</option>
              ))}
            </select>
            <span className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300">{stock.sector}</span>
            <span className="text-xs px-2.5 py-1 rounded bg-violet-500/15 text-violet-300 font-mono">Score: {rec.overall_score}/100</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300">
              {fetching ? "Syncing live API..." : liveDetail ? "Live Backend Synced" : "Snapshot Cache"}
            </span>
            <button
              onClick={() => addToWatchlist(activeSym)}
              className="text-xs px-2.5 py-1 rounded bg-blue-600/20 border border-blue-500/40 text-blue-300 hover:bg-blue-600/30"
            >
              + Watchlist
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-1.5">
            NSE: {stock.symbol} | BSE: {stock.bse_code} | ISIN: {stock.isin} | MCap: ₹{stock.market_cap_cr.toLocaleString("en-IN")} Cr | Updated: {stock.as_of_timestamp}
          </p>
        </div>
        <div className="text-right font-mono">
          <div className="text-2xl font-bold">{formatINR(stock.last_price)}</div>
          <div className={`text-xs font-semibold ${stock.day_change_pct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {formatPct(stock.day_change_pct)} • Vol {(stock.volume / 1e6).toFixed(2)}M
          </div>
        </div>
      </div>

      {(mode === "full" || mode === "technical") && (
        <div className={`rounded-xl border p-5 ${card}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-blue-400">Interactive Technical & Candlestick Suite</h3>
              <p className="text-xs text-slate-400">Trend: <span className="text-slate-200 font-semibold">{tech.trend_state}</span> • Supertrend: <span className="text-emerald-400">{tech.indicators.supertrend_dir}</span></p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              {["1D", "1W", "1M"].map((tf) => (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  className={`px-2 py-1 rounded ${timeframe === tf ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-300"}`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>
          <CandlestickChart series={tech.series} dark={dark} />
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">RSI(14): <b>{tech.indicators.rsi_14}</b></div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">MACD: <b>{tech.indicators.macd}</b></div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">ADX(14): <b>{tech.indicators.adx_14}</b></div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">ATR(14): <b>₹{tech.indicators.atr_14}</b></div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-emerald-400">Support: <b>₹{tech.support_levels[0]}</b></div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-rose-400">Resist: <b>₹{tech.resistance_levels[tech.resistance_levels.length - 1]}</b></div>
          </div>
          <div className="mt-3 space-y-1.5">
            {(tech.candlestick_patterns || []).map((p: any, i: number) => (
              <div key={i} className="text-xs p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <span className="font-bold text-blue-300">{p.name} ({p.bias}):</span> <span className="text-slate-300">{p.explanation}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(mode === "full" || mode === "predictions") && forecast && (
        <div className={`rounded-xl border p-5 ${card}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-violet-400">ML & Statistical Ensemble Forecast ({forecast.model_version})</h3>
              <p className="text-xs text-slate-400">{forecast.baselines.validation_method}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["next_session", "5d", "10d", "30d", "3m", "6m", "12m"].map((h) => (
                <button
                  key={h}
                  onClick={() => setHorizon(h)}
                  className={`px-2.5 py-1 rounded text-xs font-mono ${horizon === h ? "bg-violet-600 text-white" : "bg-slate-800 text-slate-300"}`}
                >
                  {h.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 text-xs font-mono">
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400">Central Estimate</div>
              <div className="text-lg font-bold text-violet-300 mt-0.5">{formatINR(forecast.predicted_central)} ({formatPct(forecast.expected_return_pct)})</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400">95% Confidence Cone</div>
              <div className="text-sm font-bold mt-1">₹{forecast.interval_95[0]} – ₹{forecast.interval_95[1]}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400">Prob. Positive Return</div>
              <div className="text-lg font-bold text-emerald-400 mt-0.5">{forecast.prob_positive_return_pct}%</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400">Annualized Volatility</div>
              <div className="text-lg font-bold text-amber-300 mt-0.5">{forecast.expected_annualized_volatility_pct}%</div>
            </div>
          </div>
          <ForecastConeChart trajectory={forecast.trajectory} dark={dark} />
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2">Model Family</th>
                  <th className="py-2 text-right">Target Est.</th>
                  <th className="py-2 text-right">Weight</th>
                  <th className="py-2 text-right">OOS RMSE</th>
                  <th className="py-2 text-right">OOS MAPE</th>
                  <th className="py-2 text-right">Dir. Acc.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {forecast.models.map((m: any) => (
                  <tr key={m.model}>
                    <td className="py-2 font-sans">{m.model}</td>
                    <td className="py-2 text-right">{formatINR(m.predicted_price)}</td>
                    <td className="py-2 text-right text-violet-300">{m.ensemble_weight_pct}%</td>
                    <td className="py-2 text-right">₹{m.oos_rmse}</td>
                    <td className="py-2 text-right">{m.oos_mape_pct}%</td>
                    <td className="py-2 text-right text-emerald-400">{m.directional_accuracy_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-amber-300/90">{forecast.uncertainty_disclaimer}</p>
        </div>
      )}

      {(mode === "full" || mode === "fundamental") && (
        <div className={`rounded-xl border p-5 ${card}`}>
          <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400 mb-3">Fundamental Quality, Multi-Year Financials & Interactive DCF Simulator</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs font-mono mb-4">
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">P/E: <b>{stock.fundamentals.pe}x</b> (Sec {fund.sector_avg_pe}x)</div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">P/B: <b>{stock.fundamentals.pb}x</b></div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">ROE: <b>{stock.fundamentals.roe}%</b></div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">ROCE: <b>{stock.fundamentals.roce}%</b></div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">D/E: <b>{stock.fundamentals.debt_to_equity}x</b></div>
            <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">3Y EPS CAGR: <b>{stock.fundamentals.eps_growth_3y}%</b></div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 mb-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center text-xs">
            <div>
              <label className="text-slate-400">WACC Discount Rate: <b>{wacc.toFixed(1)}%</b></label>
              <input type="range" min={8.5} max={15.0} step={0.5} value={wacc} onChange={(e) => setWacc(Number(e.target.value))} className="w-full mt-1" />
            </div>
            <div>
              <label className="text-slate-400">Terminal Growth Rate: <b>{termGrowth.toFixed(1)}%</b></label>
              <input type="range" min={3.0} max={7.0} step={0.5} value={termGrowth} onChange={(e) => setTermGrowth(Number(e.target.value))} className="w-full mt-1" />
            </div>
            <div className="text-right font-mono">
              <div className="text-slate-400">Simulated DCF Fair Value</div>
              <div className="text-lg font-bold text-emerald-400">{formatINR(simDCF)} ({formatPct(((simDCF - stock.last_price) / stock.last_price) * 100)})</div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2">Fiscal Year</th>
                  <th className="py-2 text-right">Revenue (₹ Cr)</th>
                  <th className="py-2 text-right">EBITDA (₹ Cr)</th>
                  <th className="py-2 text-right">PAT (₹ Cr)</th>
                  <th className="py-2 text-right">EPS (₹)</th>
                  <th className="py-2 text-right">ROE %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {(stock.fundamentals.history || []).map((row: any) => (
                  <tr key={row.year}>
                    <td className="py-2 font-bold">{row.year}</td>
                    <td className="py-2 text-right">{row.revenue.toLocaleString("en-IN")}</td>
                    <td className="py-2 text-right">{row.ebitda.toLocaleString("en-IN")}</td>
                    <td className="py-2 text-right">{row.pat.toLocaleString("en-IN")}</td>
                    <td className="py-2 text-right">{row.eps}</td>
                    <td className="py-2 text-right text-emerald-400">{row.roe}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
