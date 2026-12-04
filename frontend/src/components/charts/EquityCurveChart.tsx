"use client";
import React from "react";

export function EquityCurveChart({ curve, dark = true }: { curve: any[]; dark?: boolean }) {
  if (!curve || curve.length === 0) return null;
  const W = 820;
  const H = 250;
  const padL = 66;
  const padR = 16;
  const padT = 18;
  const padB = 30;

  const vals = curve.flatMap((c) => [c.strategy_equity, c.benchmark_equity]);
  const maxV = Math.max(...vals) * 1.01;
  const minV = Math.min(...vals) * 0.99;
  const rangeV = Math.max(maxV - minV, 1);

  const xScale = (i: number) => padL + (i / Math.max(curve.length - 1, 1)) * (W - padL - padR);
  const yScale = (v: number) => padT + ((maxV - v) / rangeV) * (H - padT - padB);

  const stratPath = curve.map((c, i) => `${i === 0 ? "M" : "L"}${xScale(i).toFixed(1)},${yScale(c.strategy_equity).toFixed(1)}`).join(" ");
  const benchPath = curve.map((c, i) => `${i === 0 ? "M" : "L"}${xScale(i).toFixed(1)},${yScale(c.benchmark_equity).toFixed(1)}`).join(" ");

  const strokeGrid = dark ? "#1E293B" : "#E2E8F0";
  const textFill = dark ? "#94A3B8" : "#475569";

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none">
        {[0, 0.33, 0.66, 1].map((t, idx) => {
          const val = minV + t * rangeV;
          const y = yScale(val);
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={strokeGrid} strokeDasharray="3 3" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={textFill} fontFamily="monospace">
                ₹{(val / 1000).toFixed(0)}k
              </text>
            </g>
          );
        })}
        <path d={benchPath} fill="none" stroke="#64748B" strokeWidth="1.8" strokeDasharray="4 3" />
        <path d={stratPath} fill="none" stroke="#10B981" strokeWidth="2.4" />
      </svg>
    </div>
  );
}
