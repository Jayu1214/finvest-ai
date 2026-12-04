"use client";
import React from "react";

export function ForecastConeChart({ trajectory, dark = true }: { trajectory: any[]; dark?: boolean }) {
  if (!trajectory || trajectory.length === 0) return null;
  const W = 820;
  const H = 280;
  const padL = 58;
  const padR = 20;
  const padT = 18;
  const padB = 34;

  const vals: number[] = [];
  trajectory.forEach((p) => {
    if (p.actual != null) vals.push(p.actual);
    if (p.upper_95 != null) vals.push(p.upper_95);
    if (p.lower_95 != null) vals.push(p.lower_95);
  });
  const maxP = Math.max(...vals) * 1.01;
  const minP = Math.min(...vals) * 0.99;
  const rangeP = Math.max(maxP - minP, 1);

  const xScale = (i: number) => padL + (i / Math.max(trajectory.length - 1, 1)) * (W - padL - padR);
  const yScale = (p: number) => padT + ((maxP - p) / rangeP) * (H - padT - padB);

  const actualPts = trajectory
    .map((p, i) => (p.actual != null ? `${i === 0 ? "M" : "L"}${xScale(i).toFixed(1)},${yScale(p.actual).toFixed(1)}` : null))
    .filter(Boolean)
    .join(" ");

  const predIndices = trajectory.map((p, i) => (p.predicted != null ? i : -1)).filter((i) => i >= 0);
  const firstPredIdx = predIndices[0] ?? 0;
  const lastActualIdx = Math.max(0, firstPredIdx - 1);

  const predLine = [lastActualIdx, ...predIndices]
    .map((idx, k) => {
      const val = idx === lastActualIdx ? trajectory[idx].actual : trajectory[idx].predicted;
      return `${k === 0 ? "M" : "L"}${xScale(idx).toFixed(1)},${yScale(val).toFixed(1)}`;
    })
    .join(" ");

  const coneUpper = [lastActualIdx, ...predIndices].map((idx) => {
    const val = idx === lastActualIdx ? trajectory[idx].actual : trajectory[idx].upper_95;
    return `${xScale(idx).toFixed(1)},${yScale(val).toFixed(1)}`;
  });
  const coneLower = [...predIndices, lastActualIdx].reverse().map((idx) => {
    const val = idx === lastActualIdx ? trajectory[idx].actual : trajectory[idx].lower_95;
    return `${xScale(idx).toFixed(1)},${yScale(val).toFixed(1)}`;
  });
  const poly95 = `M ${coneUpper.join(" L ")} L ${coneLower.join(" L ")} Z`;

  const strokeGrid = dark ? "#1E293B" : "#E2E8F0";
  const textFill = dark ? "#94A3B8" : "#475569";

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none">
        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const val = minP + t * rangeP;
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
        <path d={poly95} fill="#8B5CF6" opacity="0.22" />
        <path d={actualPts} fill="none" stroke="#3B82F6" strokeWidth="2.2" />
        <path d={predLine} fill="none" stroke="#A78BFA" strokeWidth="2.2" strokeDasharray="5 3" />
        {trajectory.map((p, i) =>
          i % 6 === 0 ? (
            <text key={i} x={xScale(i)} y={H - 10} textAnchor="middle" fontSize="9.5" fill={textFill} fontFamily="monospace">
              {String(p.step).replace("2026-", "")}
            </text>
          ) : null
        )}
      </svg>
    </div>
  );
}
