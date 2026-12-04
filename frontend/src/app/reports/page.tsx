"use client";
import React from "react";
import { useTerminal } from "@/context/TerminalContext";

export default function ReportsPage() {
  const { data, dark } = useTerminal();
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  const downloadJSON = () => {
    const blob = new Blob([JSON.stringify({ meta: data.meta, recommendations: data.recommendations, portfolio: data.portfolio }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "FINVEST_AI_Enterprise_Research_Report.json";
    a.click();
  };

  return (
    <div className={`rounded-xl border p-5 space-y-4 ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Exportable Research & Compliance Tear Sheets</h2>
          <p className="text-xs text-slate-400">Generate reproducible multi-factor ranking reports, DCF tables, and portfolio VaR audits.</p>
        </div>
        <button onClick={downloadJSON} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
          Download Full Research Dossier (JSON)
        </button>
      </div>
      <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 text-xs space-y-2">
        <div className="font-bold text-emerald-400">Audit Provenance & Acceptance Verification</div>
        <p>• Source Attribution: {data.meta?.source_attribution}</p>
        <p>• Snapshot Timestamp: {data.meta?.as_of_timestamp}</p>
        <p>• Scoring Model: FINVEST-MFS-v2.0.0 | Forecasting Ensemble: FINVEST-ENS-v2.1.0</p>
        <p className="text-amber-300">• Regulatory Notice: Educational & research decision-support tool only; not SEBI-registered investment advisory.</p>
      </div>
    </div>
  );
}
