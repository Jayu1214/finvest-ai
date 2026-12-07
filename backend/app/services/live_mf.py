import json
import math
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Optional, Tuple
from app.services.news_sentiment import MUTUAL_FUNDS_DATA

# Flagship AMFI Direct-Growth schemes pre-analyzed on startup + full 2,500+ AMFI Direct-Growth directory search
TOP_MF_SCHEMES = [
    ("122639", "Equity - Flexi Cap", 0.63, "NIFTY 500 TRI", "Rajeev Thakkar & Raunak Onkar"),
    ("118989", "Equity - Mid Cap", 0.74, "NIFTY Midcap 150 TRI", "Chirag Setalvad"),
    ("120716", "Index Fund - Large Cap", 0.18, "NIFTY 50 TRI", "Sharwan Kumar Goyal"),
    ("125497", "Equity - Small Cap", 0.69, "BSE 250 SmallCap TRI", "R. Srinivasan"),
    ("119598", "Hybrid - Dynamic Asset Allocation", 0.85, "CRISIL Hybrid 50+50", "Sankaran Naren"),
    ("120586", "Equity - ELSS (Tax Saving)", 0.58, "NIFTY 500 TRI", "Neelesh Surana"),
    ("118632", "Equity - Large Cap", 0.67, "BSE 100 TRI", "Sailesh Raj Bhan"),
    ("120847", "Equity - Multi Cap", 0.76, "NIFTY 500 Multicap 50:25:25", "Sandeep Tandon"),
    ("119062", "Debt - Corporate Bond (AAA)", 0.34, "NIFTY Corporate Bond Index", "Anupam Joshi"),
    ("120505", "Equity - Focused Fund", 0.68, "NIFTY 500 TRI", "Roshi Jain"),
    ("118778", "Equity - Small Cap", 0.71, "NIFTY Smallcap 250 TRI", "Samir Rachh"),
    ("120465", "Equity - Large & Mid Cap", 0.65, "NIFTY LargeMidcap 250 TRI", "Gopal Agrawal"),
]

_MF_DIRECTORY: Dict[str, Any] = {"items": [], "ts": 0.0}
_MF_METRICS_CACHE: Dict[str, Dict[str, Any]] = {}


def load_all_amfi_direct_growth_schemes() -> List[Dict[str, Any]]:
    """Fetch the complete official AMFI Mutual Fund directory from api.mfapi.in/mf."""
    if _MF_DIRECTORY["items"] and (time.time() - _MF_DIRECTORY["ts"]) < 21600:
        return _MF_DIRECTORY["items"]

    req = urllib.request.Request("https://api.mfapi.in/mf", headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=8.0) as resp:
            all_schemes = json.loads(resp.read().decode("utf-8"))
        direct_growth = []
        for s in all_schemes:
            name = str(s.get("schemeName") or "")
            nl = name.lower()
            if "direct" in nl and "growth" in nl and "idcw" not in nl and "dividend" not in nl:
                cat = (
                    "Small Cap" if "small cap" in nl else
                    "Mid Cap" if "mid cap" in nl or "midcap" in nl else
                    "Flexi / Multi Cap" if "flexi" in nl or "multi cap" in nl else
                    "Large Cap" if "large cap" in nl or "bluechip" in nl else
                    "Index / ETF" if "index" in nl or "nifty" in nl or "sensex" in nl else
                    "ELSS Tax Saver" if "elss" in nl or "tax" in nl else
                    "Hybrid / BAF" if "hybrid" in nl or "balanced" in nl or "advantage" in nl else
                    "Debt / Liquid" if "liquid" in nl or "bond" in nl or "gilt" in nl or "debt" in nl else
                    "Sectoral / Thematic"
                )
                direct_growth.append({
                    "scheme_code": str(s.get("schemeCode")),
                    "name": name,
                    "category": cat,
                })
        if direct_growth:
            _MF_DIRECTORY["items"] = direct_growth
            _MF_DIRECTORY["ts"] = time.time()
            return direct_growth
    except Exception:
        pass
    return [{"scheme_code": c, "name": f"AMFI Scheme {c}", "category": cat} for c, cat, _, _, _ in TOP_MF_SCHEMES]


def compute_nav_metrics(
    scheme_code: str,
    category: str = "Equity - Direct Growth",
    ter: float = 0.65,
    benchmark: str = "NIFTY 500 TRI",
    manager: str = "AMFI Registered Fund Manager",
) -> Optional[Dict[str, Any]]:
    code_clean = str(scheme_code).replace("AMFI-", "").strip()
    if code_clean in _MF_METRICS_CACHE:
        return _MF_METRICS_CACHE[code_clean]

    url = f"https://api.mfapi.in/mf/{code_clean}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=5.5) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except Exception:
        return None

    meta = payload.get("meta") or {}
    nav_rows = payload.get("data") or []
    if len(nav_rows) < 60:
        return None

    parsed = []
    for r in nav_rows[:1300]:
        try:
            parsed.append((r["date"], float(r["nav"])))
        except Exception:
            continue
    if len(parsed) < 50:
        return None

    latest_date, latest_nav = parsed[0]
    nav_1y = parsed[min(248, len(parsed) - 1)][1]
    nav_3y = parsed[min(744, len(parsed) - 1)][1]
    nav_5y = parsed[min(1240, len(parsed) - 1)][1]

    years_1 = max(min(248, len(parsed) - 1) / 248.0, 0.25)
    years_3 = max(min(744, len(parsed) - 1) / 248.0, 0.5)
    years_5 = max(min(1240, len(parsed) - 1) / 248.0, 0.5)

    cagr_1y = round((((latest_nav / nav_1y) ** (1.0 / years_1)) - 1.0) * 100.0, 2)
    cagr_3y = round((((latest_nav / nav_3y) ** (1.0 / years_3)) - 1.0) * 100.0, 2)
    cagr_5y = round((((latest_nav / nav_5y) ** (1.0 / years_5)) - 1.0) * 100.0, 2)

    chron = [p[1] for p in reversed(parsed[:750])]
    daily_rets = [(chron[i] - chron[i - 1]) / chron[i - 1] for i in range(1, len(chron)) if chron[i - 1] > 0]
    n = max(len(daily_rets), 1)
    mean_d = sum(daily_rets) / n
    var_d = sum((r - mean_d) ** 2 for r in daily_rets) / n
    std_ann = math.sqrt(var_d) * math.sqrt(252)

    neg_rets = [r for r in daily_rets if r < 0]
    down_var = sum(r ** 2 for r in neg_rets) / max(len(neg_rets), 1)
    down_ann = math.sqrt(down_var) * math.sqrt(252)

    rf = 0.065
    ann_ret = mean_d * 252
    sharpe = round((ann_ret - rf) / max(std_ann, 0.005), 2)
    sortino = round((ann_ret - rf) / max(down_ann, 0.005), 2)

    peak = chron[0]
    max_dd = 0.0
    for val in chron:
        if val > peak:
            peak = val
        dd = ((val - peak) / peak) * 100.0
        if dd < max_dd:
            max_dd = dd

    nav_sparkline = [round(v, 2) for v in chron[::max(1, len(chron) // 24)]]

    record = {
        "scheme_code": f"AMFI-{code_clean}",
        "name": meta.get("scheme_name") or f"Scheme {code_clean}",
        "fund_house": meta.get("fund_house") or "AMFI Registered AMC",
        "category": meta.get("scheme_category") or category,
        "expense_ratio": ter,
        "nav": round(latest_nav, 2),
        "nav_date": latest_date,
        "cagr_1y": cagr_1y,
        "cagr_3y": cagr_3y,
        "cagr_5y": cagr_5y,
        "benchmark": benchmark,
        "sharpe_ratio": sharpe,
        "sortino_ratio": sortino,
        "std_dev": round(std_ann * 100.0, 2),
        "max_drawdown": round(max_dd, 2),
        "fund_manager": manager,
        "nav_history_sparkline": nav_sparkline,
        "source_attribution": "LIVE AMFI NAV API (api.mfapi.in)",
    }
    _MF_METRICS_CACHE[code_clean] = record
    return record


def get_live_mutual_funds(
    search: str = "",
    category: str = "ALL",
    sort_by: str = "cagr_3y",
    order: str = "desc",
) -> Tuple[List[Dict[str, Any]], int]:
    all_dir = load_all_amfi_direct_growth_schemes()
    total_catalog = len(all_dir)

    if search.strip() or category != "ALL":
        q = search.strip().lower()
        matches = [
            s for s in all_dir
            if (category == "ALL" or category.lower() in s["category"].lower())
            and (not q or q in s["name"].lower() or q in s["scheme_code"])
        ][:15]
        with ThreadPoolExecutor(max_workers=10) as pool:
            res = list(pool.map(lambda m: compute_nav_metrics(m["scheme_code"], m["category"]), matches))
        funds = [r for r in res if r is not None]
    else:
        with ThreadPoolExecutor(max_workers=12) as pool:
            res = list(pool.map(lambda item: compute_nav_metrics(*item), TOP_MF_SCHEMES))
        funds = [r for r in res if r is not None] or list(MUTUAL_FUNDS_DATA)

    reverse = order.lower() != "asc"
    valid_keys = {"cagr_1y", "cagr_3y", "cagr_5y", "sharpe_ratio", "sortino_ratio", "expense_ratio", "std_dev", "max_drawdown", "nav"}
    key = sort_by if sort_by in valid_keys else "cagr_3y"
    funds.sort(key=lambda x: float(x.get(key) or 0.0), reverse=reverse)
    return funds, total_catalog
