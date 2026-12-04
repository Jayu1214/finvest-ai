"use client";
import React from "react";

export function CandlestickChart({
  series,
  showEMA = true,
  showBB = true,
  dark = true,
}: {
  series: any[];
  showEMA?: boolean;
  showBB?: boolean;
  dark?: boolean;
}) {
  if (!series || series.length === 0) return null;
  const data = series.slice(-65);
  const W = 820;
  const H = 310;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 34;

  const highs = data.map((d) => (showBB ? Math.max(d.high, d.bb_upper || d.high) : d.high));
  const lows = data.map((d) => (showBB ? Math.min(d.low, d.bb_lower || d.low) : d.low));
  const maxP = Math.max(...highs) * 1.005;
  const minP = Math.min(...lows) * 0.995;
  const rangeP = Math.max(maxP - minP, 1);

  const xScale = (i: number) => padL + (i / Math.max(data.length - 1, 1)) * (W - padL - padR);
  const yScale = (p: number) => padT + ((maxP - p) / rangeP) * (H - padT - padB);
  const candleW = Math.max(3, ((W - padL - padR) / data.length) * 0.58);

  const linePath = (key: string) =>
    data.map((d, i) => `${i === 0 ? "M" : "L"}${xScale(i).toFixed(1)},${yScale(d[key]).toFixed(1)}`).join(" ");

  const strokeGrid = dark ? "#1E293B" : "#E2E8F0";
  const textFill = dark ? "#94A3B8" : "#475569";

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none">
        {Array.from({ length: 5 }).map((_, idx) => {
          const val = minP + (idx / 4) * rangeP;
          const y = yScale(val);
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={strokeGrid} strokeDasharray="3 3" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={textFill} fontFamily="monospace">
                {val.toFixed(0)}
              </text>
            </g>
          );
        })}
        {showBB && (
          <>
            <path d={linePath("bb_upper")} fill="none" stroke="#8B5CF6" strokeWidth="1" strokeDasharray="4 3" opacity="0.75" />
            <path d={linePath("bb_lower")} fill="none" stroke="#8B5CF6" strokeWidth="1" strokeDasharray="4 3" opacity="0.75" />
          </>
        )}
        {showEMA && (
          <>
            <path d={linePath("ema_20")} fill="none" stroke="#3B82F6" strokeWidth="1.6" />
            <path d={linePath("ema_50")} fill="none" stroke="#F59E0B" strokeWidth="1.6" />
          </>
        )}
        {data.map((d, i) => {
          const x = xScale(i);
          const up = d.close >= d.open;
          const color = up ? "#10B981" : "#EF4444";
          const yTop = yScale(Math.max(d.open, d.close));
          const yBot = yScale(Math.min(d.open, d.close));
          return (
            <g key={d.ts}>
              <line x1={x} y1={yScale(d.high)} x2={x} y2={yScale(d.low)} stroke={color} strokeWidth="1.1" />
              <rect x={x - candleW / 2} y={yTop} width={candleW} height={Math.max(1.5, yBot - yTop)} fill={color} rx="0.8" />
              {i % 13 === 0 && (
                <text x={x} y={H - 10} textAnchor="middle" fontSize="9.5" fill={textFill} fontFamily="monospace">
                  {String(d.ts).slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
