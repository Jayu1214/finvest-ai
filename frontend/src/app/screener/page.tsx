"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useTerminal } from "@/context/TerminalContext";
import { Sparkline } from "@/components/charts/Sparkline";
import { apiGet, formatINR, formatPct } from "@/lib/api";

export default function ScreenerPage() {
  const { data, dark } = useTerminal();
  const [sector, setSector] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<string>("overall_score");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [rows, setRows] = useState<any[]>(() => data.stocks || []);
  const [totalCount, setTotalCount] = useState<number>(() => data.total_nse_universe || data.stocks?.length || 2100);
  const [sectors, setSectors] = useState<string[]>(() => ["ALL", ...Array.from(new Set((data.stocks || []).map((s: any) => s.sector))) as string[]]);
  const [loading, setLoading] = useState(false);

  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const limit = 50;

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      search,
      sector,
      page: String(page),
      limit: String(limit),
      sort_by: sortBy,
      order: sortDir,
    });
    apiGet<any>(`/api/stocks?${params.toString()}`, 25000).then((res) => {
      if (active && res?.stocks) {
        setRows(res.stocks);
        setTotalCount(res.total || res.stocks.length);
        if (res.sectors?.length) {
          setSectors(["ALL", ...res.sectors]);
        }
      }
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [search, sector, page, sortBy, sortDir]);

  const toggleSort = (col: string) => {
    if (sortBy === col) setSortDir(sortDir === "desc" ? "asc" : "desc");
    else { setSortBy(col); setSortDir("desc"); }
  };

  const sortArrow = (col: string) => (sortBy === col ? (sortDir === "desc" ? " ↓" : " ↑") : "");
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  return (
    <div className="space-y-4">
      <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${card}`}>
        <div className="flex flex-wrap items-center gap-3 flex-1 text-xs">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={`Filter across all ${totalCount.toLocaleString("en-IN")} NSE companies (Symbol, Name, or ISIN)...`}
            className="flex-1 min-w-[240px] rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-slate-100"
          />
          <select
            value={sector}
            onChange={(e) => { setSector(e.target.value); setPage(1); }}
            className="rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-slate-100 max-w-xs"
          >
            {sectors.map((sec) => <option key={sec} value={sec}>{sec}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="text-slate-400">{loading ? "Fetching live..." : `${totalCount.toLocaleString("en-IN")} NSE Equities`}</span>
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-2.5 py-1 rounded bg-slate-800 disabled:opacity-40">← Prev</button>
          <span className="px-2">Pg {page}/{totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="px-2.5 py-1 rounded bg-slate-800 disabled:opacity-40">Next →</button>
        </div>
      </div>

      <div className={`rounded-xl border overflow-x-auto ${card}`}>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase select-none">
            <tr>
              <th className="p-3">Symbol / ISIN</th>
              <th className="p-3">5D Curve</th>
              <th onClick={() => toggleSort("market_cap_cr")} className="p-3 text-right cursor-pointer hover:text-cyan-300">MCap Cr{sortArrow("market_cap_cr")}</th>
              <th onClick={() => toggleSort("last_price")} className="p-3 text-right cursor-pointer hover:text-cyan-300">LTP (₹){sortArrow("last_price")}</th>
              <th onClick={() => toggleSort("day_change_pct")} className="p-3 text-right cursor-pointer hover:text-cyan-300">1D %{sortArrow("day_change_pct")}</th>
              <th onClick={() => toggleSort("pe")} className="p-3 text-right cursor-pointer hover:text-cyan-300">P/E{sortArrow("pe")}</th>
              <th onClick={() => toggleSort("roe")} className="p-3 text-right cursor-pointer hover:text-cyan-300">ROE %{sortArrow("roe")}</th>
              <th onClick={() => toggleSort("rsi_14")} className="p-3 text-right cursor-pointer hover:text-cyan-300">RSI{sortArrow("rsi_14")}</th>
              <th onClick={() => toggleSort("overall_score")} className="p-3 text-right cursor-pointer hover:text-cyan-300">Quant{sortArrow("overall_score")}</th>
              <th className="p-3">Setup</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {rows.map((s: any) => (
              <tr key={s.symbol} className="hover:bg-slate-800/40">
                <td className="p-3 font-bold text-cyan-400">
                  <Link href={`/stocks/${s.symbol}`} className="hover:underline">{s.symbol}</Link>
                  <span className="block font-normal text-[11px] text-slate-400 truncate max-w-[220px]">{s.name} • {s.sector}</span>
                </td>
                <td className="p-3"><Sparkline values={s.sparkline} positive={(s.day_change_pct || 0) >= 0} width={60} height={20} /></td>
                <td className="p-3 text-right font-mono text-slate-300">{s.market_cap_cr > 0 ? Number(s.market_cap_cr).toLocaleString("en-IN") : "—"}</td>
                <td className="p-3 text-right font-mono font-semibold">{s.last_price > 0 ? formatINR(s.last_price) : "—"}</td>
                <td className={`p-3 text-right font-mono ${(s.day_change_pct || 0) >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{formatPct(s.day_change_pct)}</td>
                <td className="p-3 text-right font-mono">{s.fundamentals?.pe ? `${s.fundamentals.pe}x` : "—"}</td>
                <td className="p-3 text-right font-mono">{s.fundamentals?.roe ? `${s.fundamentals.roe}%` : "—"}</td>
                <td className="p-3 text-right font-mono">{s.rsi_14 ?? "—"}</td>
                <td className="p-3 text-right font-mono font-bold text-violet-300">{s.overall_score ?? "—"}</td>
                <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[11px]">{s.classification || "Inspect"}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
