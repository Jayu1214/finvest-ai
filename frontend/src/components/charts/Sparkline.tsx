"use client";
import React from "react";

export function Sparkline({
  values,
  positive = true,
  width = 88,
  height = 28,
}: {
  values?: number[];
  positive?: boolean;
  width?: number;
  height?: number;
}) {
  const pts = values && values.length >= 2 ? values : [100, 100.3, 100.1, 100.7, 101.0];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const rng = Math.max(max - min, 0.001);
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * width;
    const y = height - 3 - ((v - min) / rng) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const color = positive ? "#10B981" : "#EF4444";
  const area = `M 0,${height} L ${coords.join(" L ")} L ${width},${height} Z`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <path d={area} fill={color} opacity="0.14" />
      <path d={`M ${coords.join(" L ")}`} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
