"use client";
import React, { useState } from "react";

export function ProTerminalChart({
  series,
  supportLevels = [],
  resistanceLevels = [],
  dark = true,
}: {
  series: any[];
  supportLevels?: number[];
  resistanceLevels?: number[];
  dark?: boolean;
}) {
  const data = (series || []).slice(-80);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [chartStyle, setChartStyle] = useState<"candle" | "area">("candle");
  const [oscillator, setOscillator] = useState<"rsi" | "macd">("rsi");
  const [showEMA, setShowEMA] = useState(true);
  const [showBB, setShowBB] = useState(true);
  const [showVWAP, setShowVWAP] = useState(true);

  if (!data.length) return null;

  const activeBar = hoverIdx !== null && data[hoverIdx] ? data[hoverIdx] : data[data.length - 1];
  const W = 900;
  const H = 430;
  const padL = 62;
  const padR = 16;
  const priceTop = 18;
  const priceBot = 245;
  const volTop = 258;
  const volBot = 315;
  const oscTop = 330;
  const oscBot = 406;

  const highs = data.map((d) => (showBB ? Math.max(d.high, d.bb_upper || d.high) : d.high));
  const lows = data.map((d) => (showBB ? Math.min(d.low, d.bb_lower || d.low) : d.low));
  const maxP = Math.max(...highs) * 1.004;
  const minP = Math.min(...lows) * 0.996;
  const rngP = Math.max(maxP - minP, 1);

  const maxVol = Math.max(...data.map((d) => d.volume || 1), 1);
  const xs = (i: number) => padL + (i / Math.max(data.length - 1, 1)) * (W - padL - padR);
  const yPrice = (p: number) => priceTop + ((maxP - p) / rngP) * (priceBot - priceTop);
  const yVol = (v: number) => volBot - (v / maxVol) * (volBot - volTop);
  const yRsi = (r: number) => oscBot - (Math.min(Math.max(r, 0), 100) / 100) * (oscBot - oscTop);

  const macdVals = data.flatMap((d) => [d.macd || 0, d.macd_signal || 0, d.macd_hist || 0]);
  const maxMacd = Math.max(...macdVals.map((v) => Math.abs(v)), 0.5);
  const yMacd = (m: number) => (oscTop + oscBot) / 2 - (m / maxMacd) * ((oscBot - oscTop) / 2);

  const candleW = Math.max(3, ((W - padL - padR) / data.length) * 0.6);
  const linePath = (fn: (d: any) => number) =>
    data.map((d, i) => `${i === 0 ? "M" : "L"}${xs(i).toFixed(1)},${fn(d).toFixed(1)}`).join(" ");

  const bbPoly =
    `M ${data.map((d, i) => `${xs(i).toFixed(1)},${yPrice(d.bb_upper).toFixed(1)}`).join(" L ")} ` +
    `L ${[...data].reverse().map((d, i) => `${xs(data.length - 1 - i).toFixed(1)},${yPrice(d.bb_lower).toFixed(1)}`).join(" L ")} Z`;

  const areaPoly =
    `M ${xs(0).toFixed(1)},${priceBot} ` +
    `L ${data.map((d, i) => `${xs(i).toFixed(1)},${yPrice(d.close).toFixed(1)}`).join(" L ")} ` +
    `L ${xs(data.length - 1).toFixed(1)},${priceBot} Z`;

  const gridStroke = dark ? "#1E293B" : "#E2E8F0";
  const textFill = dark ? "#94A3B8" : "#475569";

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-slate-400">{activeBar.ts}</span>
          <span>O:<b className="text-slate-100 ml-0.5">{activeBar.open}</b></span>
          <span>H:<b className="text-emerald-400 ml-0.5">{activeBar.high}</b></span>
          <span>L:<b className="text-rose-400 ml-0.5">{activeBar.low}</b></span>
          <span>C:<b className="text-cyan-300 ml-0.5">{activeBar.close}</b></span>
          <span>Vol:<b className="text-slate-200 ml-0.5">{(activeBar.volume / 1e6).toFixed(2)}M</b></span>
          <span>RSI:<b className="text-amber-300 ml-0.5">{activeBar.rsi_14}</b></span>
          <span>MACD:<b className="text-violet-300 ml-0.5">{activeBar.macd}</b></span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-sans text-[11px]">
          <button onClick={() => setChartStyle(chartStyle === "candle" ? "area" : "candle")} className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">
            {chartStyle === "candle" ? "Candles" : "Area"}
          </button>
          <button onClick={() => setShowEMA(!showEMA)} className={`px-2 py-0.5 rounded border ${showEMA ? "bg-blue-600/25 border-blue-500/50 text-blue-300" : "bg-slate-800 border-slate-700 text-slate-400"}`}>
            EMA 20/50
          </button>
          <button onClick={() => setShowBB(!showBB)} className={`px-2 py-0.5 rounded border ${showBB ? "bg-violet-600/25 border-violet-500/50 text-violet-300" : "bg-slate-800 border-slate-700 text-slate-400"}`}>
            Bollinger
          </button>
          <button onClick={() => setShowVWAP(!showVWAP)} className={`px-2 py-0.5 rounded border ${showVWAP ? "bg-amber-600/25 border-amber-500/50 text-amber-300" : "bg-slate-800 border-slate-700 text-slate-400"}`}>
            VWAP
          </button>
          <button onClick={() => setOscillator(oscillator === "rsi" ? "macd" : "rsi")} className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
            Osc: {oscillator.toUpperCase()}
          </button>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none cursor-crosshair" onMouseLeave={() => setHoverIdx(null)}>
          {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
            const val = minP + t * rngP;
            const y = yPrice(val);
            return (
              <g key={idx}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={gridStroke} strokeDasharray="3 3" />
                <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={textFill} fontFamily="monospace">
                  {val.toFixed(0)}
                </text>
              </g>
            );
          })}
          {supportLevels.slice(0, 1).map((sup) =>
            sup >= minP && sup <= maxP ? (
              <line key={sup} x1={padL} y1={yPrice(sup)} x2={W - padR} y2={yPrice(sup)} stroke="#10B981" strokeWidth="1" strokeDasharray="6 4" opacity="0.6" />
            ) : null
          )}
          {resistanceLevels.slice(-1).map((res) =>
            res >= minP && res <= maxP ? (
              <line key={res} x1={padL} y1={yPrice(res)} x2={W - padR} y2={yPrice(res)} stroke="#EF4444" strokeWidth="1" strokeDasharray="6 4" opacity="0.6" />
            ) : null
          )}
          {showBB && (
            <>
              <path d={bbPoly} fill="#8B5CF6" opacity="0.09" />
              <path d={linePath((d) => yPrice(d.bb_upper))} fill="none" stroke="#8B5CF6" strokeWidth="1" strokeDasharray="4 3" opacity="0.7" />
              <path d={linePath((d) => yPrice(d.bb_lower))} fill="none" stroke="#8B5CF6" strokeWidth="1" strokeDasharray="4 3" opacity="0.7" />
            </>
          )}
          {showEMA && (
            <>
              <path d={linePath((d) => yPrice(d.ema_20))} fill="none" stroke="#38BDF8" strokeWidth="1.6" />
              <path d={linePath((d) => yPrice(d.ema_50))} fill="none" stroke="#F59E0B" strokeWidth="1.6" />
            </>
          )}
          {showVWAP && <path d={linePath((d) => yPrice(d.vwap))} fill="none" stroke="#EC4899" strokeWidth="1.3" strokeDasharray="2 2" />}
          {chartStyle === "area" ? (
            <>
              <path d={areaPoly} fill="#38BDF8" opacity="0.16" />
              <path d={linePath((d) => yPrice(d.close))} fill="none" stroke="#38BDF8" strokeWidth="2.2" />
            </>
          ) : (
            data.map((d, i) => {
              const x = xs(i);
              const up = d.close >= d.open;
              const col = up ? "#10B981" : "#EF4444";
              const yt = yPrice(Math.max(d.open, d.close));
              const yb = yPrice(Math.min(d.open, d.close));
              return (
                <g key={d.ts}>
                  <line x1={x} y1={yPrice(d.high)} x2={x} y2={yPrice(d.low)} stroke={col} strokeWidth="1.1" />
                  <rect x={x - candleW / 2} y={yt} width={candleW} height={Math.max(1.5, yb - yt)} fill={col} rx="0.7" />
                </g>
              );
            })
          )}
          <line x1={padL} y1={volTop} x2={W - padR} y2={volTop} stroke={gridStroke} />
          <text x={padL - 8} y={volTop + 12} textAnchor="end" fontSize="9" fill={textFill} fontFamily="monospace">VOL</text>
          {data.map((d, i) => {
            const x = xs(i);
            const up = d.close >= d.open;
            const y = yVol(d.volume);
            return <rect key={`v-${d.ts}`} x={x - candleW / 2} y={y} width={candleW} height={Math.max(1, volBot - y)} fill={up ? "#10B981" : "#EF4444"} opacity="0.45" />;
          })}
          <line x1={padL} y1={oscTop} x2={W - padR} y2={oscTop} stroke={gridStroke} />
          {oscillator === "rsi" ? (
            <>
              <line x1={padL} y1={yRsi(70)} x2={W - padR} y2={yRsi(70)} stroke="#EF4444" strokeDasharray="3 3" opacity="0.5" />
              <line x1={padL} y1={yRsi(30)} x2={W - padR} y2={yRsi(30)} stroke="#10B981" strokeDasharray="3 3" opacity="0.5" />
              <text x={padL - 8} y={yRsi(70) + 3} textAnchor="end" fontSize="9" fill="#EF4444" fontFamily="monospace">70</text>
              <text x={padL - 8} y={yRsi(30) + 3} textAnchor="end" fontSize="9" fill="#10B981" fontFamily="monospace">30</text>
              <path d={linePath((d) => yRsi(d.rsi_14))} fill="none" stroke="#F59E0B" strokeWidth="1.7" />
            </>
          ) : (
            <>
              <line x1={padL} y1={yMacd(0)} x2={W - padR} y2={yMacd(0)} stroke={gridStroke} />
              <text x={padL - 8} y={oscTop + 12} textAnchor="end" fontSize="9" fill={textFill} fontFamily="monospace">MACD</text>
              {data.map((d, i) => {
                const x = xs(i);
                const hVal = d.macd_hist || 0;
                const y0 = yMacd(0);
                const y1 = yMacd(hVal);
                return <rect key={`m-${d.ts}`} x={x - candleW / 2} y={Math.min(y0, y1)} width={candleW} height={Math.max(1, Math.abs(y1 - y0))} fill={hVal >= 0 ? "#10B981" : "#EF4444"} opacity="0.55" />;
              })}
              <path d={linePath((d) => yMacd(d.macd))} fill="none" stroke="#38BDF8" strokeWidth="1.5" />
              <path d={linePath((d) => yMacd(d.macd_signal))} fill="none" stroke="#F59E0B" strokeWidth="1.3" />
            </>
          )}
          {hoverIdx !== null && data[hoverIdx] && (
            <line x1={xs(hoverIdx)} y1={priceTop} x2={xs(hoverIdx)} y2={oscBot} stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
          )}
          {data.map((d, i) => {
            const colW = (W - padL - padR) / data.length;
            return (
              <g key={`hit-${d.ts}`}>
                <rect x={xs(i) - colW / 2} y={priceTop} width={colW} height={oscBot - priceTop} fill="transparent" onMouseEnter={() => setHoverIdx(i)} />
                {i % 15 === 0 && (
                  <text x={xs(i)} y={H - 6} textAnchor="middle" fontSize="9.5" fill={textFill} fontFamily="monospace">
                    {String(d.ts).slice(5)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
