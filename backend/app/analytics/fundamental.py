from typing import Any, Dict, List


def evaluate_fundamentals(stock: Dict[str, Any], all_stocks: List[Dict[str, Any]]) -> Dict[str, Any]:
    f = stock["fundamentals"]
    sector = stock["sector"]
    peers = [s for s in all_stocks if s["sector"] == sector]
    avg_sector_pe = sum(p["fundamentals"]["pe"] for p in peers) / max(len(peers), 1)
    avg_sector_roe = sum(p["fundamentals"]["roe"] for p in peers) / max(len(peers), 1)

    quality = 50.0
    quality += min(max((f["roe"] - 10.0) * 1.1, -12.0), 22.0)
    quality += min(max((f["operating_margin"] - 12.0) * 0.45, -8.0), 14.0)
    if sector != "Financial Services":
        quality += 10.0 if f["debt_to_equity"] < 0.5 else (-8.0 if f["debt_to_equity"] > 1.5 else 2.0)
    else:
        quality += 8.0 if f["roa"] >= 1.8 else 0.0
    quality += 6.0 if f["fcf_cr"] > 10000 else 2.0
    quality = round(min(max(quality, 20.0), 96.0), 1)

    dcf_upside_pct = ((f["intrinsic_value_dcf"] - stock["last_price"]) / stock["last_price"]) * 100.0 if (stock.get("last_price") or 0) > 0 else 0.0
    pe_discount_pct = ((avg_sector_pe - f["pe"]) / max(avg_sector_pe, 1.0)) * 100.0
    val_score = 52.0 + dcf_upside_pct * 1.1 + pe_discount_pct * 0.5
    val_score = round(min(max(val_score, 18.0), 94.0), 1)

    growth_score = 45.0 + f["revenue_growth_3y"] * 1.3 + f["eps_growth_3y"] * 1.4
    growth_score = round(min(max(growth_score, 20.0), 95.0), 1)

    flags = []
    if f["roe"] > avg_sector_roe:
        flags.append(f"ROE ({f['roe']}%) exceeds sector peer average ({avg_sector_roe:.1f}%)")
    if dcf_upside_pct > 8.0:
        flags.append(f"Trading at {dcf_upside_pct:.1f}% discount to base-case DCF estimate (₹{f['intrinsic_value_dcf']})")
    elif dcf_upside_pct < 0:
        flags.append("Trading above base-case DCF estimate; requires sustained earnings beat")
    if sector != "Financial Services" and f["debt_to_equity"] < 0.25:
        flags.append(f"Fortress balance sheet with low Debt/Equity ({f['debt_to_equity']}x)")
    if f["eps_growth_3y"] >= 15.0:
        flags.append(f"Strong 3Y EPS CAGR of {f['eps_growth_3y']}%")

    return {
        "fundamental_score": quality,
        "valuation_score": val_score,
        "growth_score": growth_score,
        "dcf_intrinsic_value": f["intrinsic_value_dcf"],
        "dcf_upside_pct": round(dcf_upside_pct, 2),
        "sector_avg_pe": round(avg_sector_pe, 2),
        "sector_avg_roe": round(avg_sector_roe, 2),
        "quality_flags": flags,
        "peer_comparison": [
            {
                "symbol": p["symbol"],
                "name": p["name"],
                "price": p["last_price"],
                "pe": p["fundamentals"]["pe"],
                "pb": p["fundamentals"]["pb"],
                "roe": p["fundamentals"]["roe"],
                "eps_growth_3y": p["fundamentals"]["eps_growth_3y"],
            }
            for p in peers
        ],
    }
