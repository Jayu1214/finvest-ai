import json
from typing import Any, Dict
from app.core.config import settings

try:
    from google import genai
except Exception:
    genai = None


def generate_grounded_assistant_reply(
    query: str,
    context_bundle: Dict[str, Any],
    api_key_override: str = "",
) -> Dict[str, Any]:
    active_key = api_key_override.strip() or settings.GEMINI_API_KEY.strip()
    stocks = context_bundle.get("stocks", [])
    recommendations = context_bundle.get("recommendations", [])
    news = context_bundle.get("news", [])
    ipos = context_bundle.get("ipos", [])
    funds = context_bundle.get("mutual_funds", [])
    macro = context_bundle.get("macro", {})
    portfolio = context_bundle.get("portfolio", {})

    if active_key and genai is not None:
        try:
            client = genai.Client(api_key=active_key)
            compact_context = {
                "timestamp": "2026-12-04T15:30:00+05:30",
                "source_attribution": "DEV SAMPLE SNAPSHOT (NSE/BSE & RBI Reference Dataset)",
                "top_recommendations": [
                    {
                        "symbol": r["symbol"],
                        "name": r["name"],
                        "price": r["last_price"],
                        "score": r["overall_score"],
                        "classification": r["classification"],
                        "factors": r["factor_scores"],
                        "entry_zone": r["trade_levels"]["entry_zone"],
                        "targets": [r["trade_levels"]["target_1"], r["trade_levels"]["target_2"]],
                        "stop_loss": r["trade_levels"]["stop_loss_reference"],
                    }
                    for r in recommendations[:12]
                ],
                "macro_highlights": macro.get("indicators", [])[:6],
                "latest_news": [{"headline": n["headline"], "symbols": n["related_symbols"], "sentiment": n["sentiment"]} for n in news[:5]],
                "portfolio_summary": portfolio.get("summary", {}),
            }
            system_prompt = (
                "You are FINVEST AI Financial Research Assistant for the Indian stock market (NSE/BSE). "
                "Answer ONLY using the provided structured dataset. Cite exact metrics, timestamps, and sources. "
                "Never guarantee future returns or fabricate metrics."
            )
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=f"{system_prompt}\n\nGROUNDED_DATA:\n{json.dumps(compact_context)}\n\nUSER_QUESTION: {query}",
            )
            if response and response.text:
                return {
                    "engine": "Google Gemini 2.5 Flash (RAG-Grounded)",
                    "answer": response.text,
                    "citations": ["FINVEST-MFS-v2.0.0 Scoring Engine", "NSE/BSE & RBI Reference Dataset (2026-12-04 15:30 IST)"],
                    "disclaimer": "Research decision-support output only; not SEBI-registered investment advice.",
                }
        except Exception:
            pass

    q_lower = query.lower()
    aliases = {
        "jio": "RELIANCE",
        "jio platform": "RELIANCE",
        "jio platforms": "RELIANCE",
        "ril": "RELIANCE",
        "airtel": "BHARTIARTL",
        "hdfc": "HDFCBANK",
        "icici": "ICICIBANK",
        "sbi": "SBIN",
        "state bank": "SBIN",
        "kotak": "KOTAKBANK",
        "l&t": "LT",
        "larsen": "LT",
        "infosys": "INFY",
        "hcl": "HCLTECH",
        "bajaj": "BAJFINANCE",
        "hul": "HINDUNILVR",
    }
    alias_note = ""
    matched_stocks = [
        s for s in stocks
        if s["symbol"].lower() in q_lower or any(word in q_lower for word in s["name"].lower().split()[:2] if len(word) > 3)
    ]
    if not matched_stocks:
        for k, sym in aliases.items():
            if k in q_lower:
                hit = next((s for s in stocks if s["symbol"] == sym), None)
                if hit:
                    matched_stocks = [hit]
                    if "jio" in k:
                        alias_note = "**Note:** Jio Platforms is a subsidiary of **Reliance Industries Ltd. (RELIANCE)** rather than a standalone listed NSE stock. Showing research for its parent company **RELIANCE**:\n\n"
                    break
    rec_map = {r["symbol"]: r for r in recommendations}

    if len(matched_stocks) >= 2:
        s1, s2 = matched_stocks[0], matched_stocks[1]
        r1, r2 = rec_map.get(s1["symbol"], {}), rec_map.get(s2["symbol"], {})
        f1, f2 = s1["fundamentals"], s2["fundamentals"]
        answer = (
            f"### Comparative Research Analysis: {s1['name']} ({s1['symbol']}) vs {s2['name']} ({s2['symbol']})\n\n"
            f"**Data Timestamp:** 2026-12-04 15:30 IST | **Source:** DEV SAMPLE SNAPSHOT (NSE/BSE Reference Dataset)\n\n"
            f"| Metric | {s1['symbol']} | {s2['symbol']} |\n"
            f"|---|---|---|\n"
            f"| Last Price | ₹{s1['last_price']:,.2f} ({s1['day_change_pct']:+.2f}%) | ₹{s2['last_price']:,.2f} ({s2['day_change_pct']:+.2f}%) |\n"
            f"| Multi-Factor Score | **{r1.get('overall_score', 'N/A')}/100** ({r1.get('classification', '')}) | **{r2.get('overall_score', 'N/A')}/100** ({r2.get('classification', '')}) |\n"
            f"| P/E & P/B | {f1['pe']}x / {f1['pb']}x | {f2['pe']}x / {f2['pb']}x |\n"
            f"| ROE / Operating Margin | {f1['roe']}% / {f1['operating_margin']}% | {f2['roe']}% / {f2['operating_margin']}% |\n"
            f"| 3Y EPS CAGR | {f1['eps_growth_3y']}% | {f2['eps_growth_3y']}% |\n"
            f"| Base DCF Intrinsic Value | ₹{f1['intrinsic_value_dcf']:,.2f} | ₹{f2['intrinsic_value_dcf']:,.2f} |\n"
        )
        return {
            "engine": "FINVEST Structured RAG Engine (Deterministic)",
            "answer": answer,
            "citations": [f"NSE/BSE Snapshot ({s1['symbol']}, {s2['symbol']})", "FINVEST-MFS-v2.0.0"],
            "disclaimer": "Educational & research comparison only; verify live filings before investing.",
        }

    if len(matched_stocks) == 1:
        s = matched_stocks[0]
        r = rec_map.get(s["symbol"], {})
        f = s["fundamentals"]
        rel_news = [n for n in news if s["symbol"] in n["related_symbols"]]
        news_line = rel_news[0]["headline"] if rel_news else "No company-specific breaking alert in current window."
        answer = (
            f"{alias_note}### Company Research Brief: {s['name']} ({s['symbol']})\n\n"
            f"- **Market Price:** ₹{s['last_price']:,.2f} ({s['day_change_pct']:+.2f}% DoD) | **Market Cap:** ₹{s['market_cap_cr']:,} Cr ({s['cap_category']})\n"
            f"- **Quantitative Research Rating:** **{r.get('overall_score')}/100 — {r.get('classification')}** (Model `FINVEST-MFS-v2.0.0`)\n"
            f"- **Fundamentals & Valuation:** P/E {f['pe']}x (Forward {f['forward_pe']}x), P/B {f['pb']}x, ROE {f['roe']}%, Operating Margin {f['operating_margin']}%, 3Y EPS CAGR {f['eps_growth_3y']}%, Base DCF Estimate ₹{f['intrinsic_value_dcf']:,.2f}.\n"
            f"- **Reference Technical Levels:** Entry Zone ₹{r['trade_levels']['entry_zone'][0]}–₹{r['trade_levels']['entry_zone'][1]} | Target 1 ₹{r['trade_levels']['target_1']} | Invalidation/Stop ₹{r['trade_levels']['stop_loss_reference']}.\n"
            f"- **Latest News Context:** {news_line}"
        )
        return {
            "engine": "FINVEST Structured RAG Engine (Deterministic)",
            "answer": answer,
            "citations": [f"Company Fundamentals & Technical Suite ({s['symbol']})", "FINVEST-MFS-v2.0.0"],
            "disclaimer": "Research decision-support output only; not a personalized recommendation.",
        }

    if "portfolio" in q_lower or "risk" in q_lower or "allocation" in q_lower:
        ps = portfolio.get("summary", {})
        diags = portfolio.get("diagnostics", [])
        diag_text = "; ".join(d["title"] for d in diags)
        answer = (
            f"### Portfolio & Risk Diagnostics Summary\n\n"
            f"- **Current Value:** ₹{ps.get('current_value', 0):,.2f} vs **Invested:** ₹{ps.get('total_invested', 0):,.2f} "
            f"(Unrealized P&L: **₹{ps.get('unrealized_pnl', 0):,.2f} / {ps.get('unrealized_pnl_pct', 0):+.2f}%**)\n"
            f"- **Risk Metrics:** Portfolio Beta `{ps.get('portfolio_beta')}`, Annualized Volatility `{ps.get('annualized_volatility_pct')}%`, "
            f"Sharpe Ratio `{ps.get('sharpe_ratio')}`, Max Drawdown `{ps.get('max_drawdown_pct')}%`, 1-Day 95% VaR `₹{ps.get('var_95_1d', 0):,.2f}`.\n"
            f"- **Key Diagnostics:** {diag_text}"
        )
        return {
            "engine": "FINVEST Portfolio Risk RAG",
            "answer": answer,
            "citations": ["FINVEST Portfolio & VaR Engine", "2026-12-04 15:30 IST Snapshot"],
            "disclaimer": "Analytical risk estimate based on historical return covariance.",
        }

    if "ipo" in q_lower:
        lines = [f"- **{i['company']}** ({i['segment']}, {i['status']}): Band ₹{i['price_band'][0]}–₹{i['price_band'][1]}, Issue ₹{i['issue_size_cr']} Cr, Score `{i['research_score']}/100`." for i in ipos]
        return {
            "engine": "FINVEST IPO Intelligence RAG",
            "answer": "### Current IPO Research Pipeline\n\n" + "\n".join(lines),
            "citations": ["NSE/BSE IPO Filings Snapshot (2026-12-04)"],
            "disclaimer": "IPO scores evaluate financial quality & peer multiples; listing gains are never guaranteed.",
        }

    if "mutual fund" in q_lower or "sip" in q_lower:
        lines = [f"- **{m['name']}** ({m['category']}): 3Y CAGR `{m['cagr_3y']}%`, 5Y CAGR `{m['cagr_5y']}%`, Sharpe `{m['sharpe_ratio']}`, Expense `{m['expense_ratio']}%`." for m in funds[:5]]
        return {
            "engine": "FINVEST Mutual Fund RAG",
            "answer": "### Top-Ranked Mutual Funds in Research Universe\n\n" + "\n".join(lines),
            "citations": ["AMFI / Scheme Factsheet Reference Snapshot (2026-12-04)"],
            "disclaimer": "Historical CAGR is backward-looking; use the SIP Calculator to model scenarios.",
        }

    top_recs = sorted(recommendations, key=lambda x: x["overall_score"], reverse=True)[:5]
    lines = [
        f"{idx+1}. **{r['symbol']}** ({r['sector']}) — Score **{r['overall_score']}/100** (`{r['classification']}`), CMP ₹{r['last_price']:,.2f}, Entry ₹{r['trade_levels']['entry_zone'][0]}–₹{r['trade_levels']['entry_zone'][1]}"
        for idx, r in enumerate(top_recs)
    ]
    answer = (
        "### FINVEST AI Market & Multi-Factor Research Summary (2026-12-04 15:30 IST)\n\n"
        "**Macro Context:** RBI MPC hiked the policy repo rate by 50 bps to **6.00%** while upgrading FY27 GDP growth to **7.5%**. "
        "NIFTY 50 closed at **25,698.90 (+0.20%)** and SENSEX at **83,796.94 (+0.52%)**, led by IT and Banking.\n\n"
        "**Top Quantitative Research Setups (Medium-Term Model `FINVEST-MFS-v2.0.0`):**\n" + "\n".join(lines)
    )
    return {
        "engine": "FINVEST Structured RAG Engine (Deterministic)",
        "answer": answer,
        "citations": ["FINVEST-MFS-v2.0.0", "NSE/BSE & RBI Reference Snapshot (2026-12-04 15:30 IST)"],
        "disclaimer": "Research decision-support summary; not a guarantee of returns.",
    }
