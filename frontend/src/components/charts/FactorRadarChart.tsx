"use client";
import React from "react";

export function FactorRadarChart({
  factors,
  size = 240,
}: {
  factors: Record<string, number>;
  size?: number;
}) {
  const axes = [
    ["fundamental", "FUND"],
    ["technical", "TECH"],
    ["valuation", "VAL"],
    ["momentum", "MOM"],
    ["growth", "GRW"],
    ["sentiment", "SENT"],
    ["market_sector", "SECT"],
  ];
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.34;

  const pointAt = (idx: number, val: number) => {
    const angle = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
    const r = (Math.min(Math.max(val, 0), 100) / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const polyPoints = axes
    .map(([key], i) => {
      const [x, y] = pointAt(i, Number(factors?.[key] ?? 60));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="mx-auto select-none">
      {[25, 50, 75, 100].map((ring) => {
        const ringPts = axes
          .map((_, i) => {
            const [x, y] = pointAt(i, ring);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(" ");
        return <polygon key={ring} points={ringPts} fill="none" stroke="#1E293B" strokeWidth="1" />;
      })}
      {axes.map(([key, label], i) => {
        const [x2, y2] = pointAt(i, 100);
        const [lx, ly] = pointAt(i, 122);
        const score = Math.round(Number(factors?.[key] ?? 0));
        return (
          <g key={key}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#1E293B" strokeWidth="1" />
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize="9.5" fill="#94A3B8" fontFamily="monospace">
              {label} {score}
            </text>
          </g>
        );
      })}
      <polygon points={polyPoints} fill="rgba(56, 189, 248, 0.24)" stroke="#38BDF8" strokeWidth="2" />
      {axes.map(([key], i) => {
        const [x, y] = pointAt(i, Number(factors?.[key] ?? 60));
        return <circle key={key} cx={x} cy={y} r="3.2" fill="#8B5CF6" stroke="#fff" strokeWidth="1" />;
      })}
    </svg>
  );
}
