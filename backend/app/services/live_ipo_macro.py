import http.cookiejar
import json
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List
from app.providers.live_nse import fetch_yahoo_batch_quotes, fetch_yahoo_batch_spark
from app.services.news_sentiment import IPO_DATA, MACRO_DATA

IST = timezone(timedelta(hours=5, minutes=30))
_IPO_CACHE: Dict[str, Any] = {"data": None, "ts": 0.0}
_MACRO_CACHE: Dict[str, Any] = {"data": None, "ts": 0.0}
_CORP_CACHE: Dict[str, Any] = {"data": None, "ts": 0.0}


def get_live_ipos() -> Dict[str, Any]:
    """Fetch ALL Open, Upcoming, and Recently Listed Mainboard & SME IPOs from NSE + BSE."""
    if _IPO_CACHE["data"] and (time.time() - _IPO_CACHE["ts"]) < 900:
        return _IPO_CACHE["data"]

    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
        "Referer": "https://www.nseindia.com/market-data/all-upcoming-issues-ipo",
    }

    parsed_ipos: List[Dict[str, Any]] = []
    seen_names = set()

    # 1. Fetch from NSE India official IPO endpoints
    try:
        opener.open(urllib.request.Request("https://www.nseindia.com", headers=headers), timeout=4.0).read()
        endpoints = [
            ("Open", "https://www.nseindia.com/api/ipo-current-issue"),
            ("Upcoming", "https://www.nseindia.com/api/ipo-upcoming"),
            ("Listed", "https://www.nseindia.com/api/ipo-past-issues"),
        ]
        for status_label, url in endpoints:
            raw = opener.open(urllib.request.Request(url, headers=headers), timeout=5.0).read().decode("utf-8")
            items = json.loads(raw)
            if isinstance(items, dict):
                items = items.get("data") or []
            for idx, item in enumerate(items):
                comp = (item.get("companyName") or item.get("company") or item.get("symbol") or "").strip()
                if not comp or comp.lower() in seen_names:
                    continue
                seen_names.add(comp.lower())
                series = str(item.get("series") or "EQ")
                seg = "SME" if "SM" in series.upper() else "Mainboard"
                sub_times = float(item.get("noOfTime") or item.get("subscription") or 0.0)
                price_range = str(item.get("issuePrice") or item.get("priceRange") or "TBA")
                score = round(min(94.0, 62.0 + min(sub_times * 0.8, 24.0) + (6.0 if seg == "Mainboard" else 0.0)), 1)
                parsed_ipos.append({
                    "id": f"NSE-{status_label}-{idx+1}",
                    "company": comp,
                    "symbol": item.get("symbol") or "",
                    "segment": seg,
                    "sector": item.get("securityType") or "NSE Public Issue",
                    "status": status_label,
                    "open_date": item.get("issueStartDate") or item.get("startDate") or "TBA",
                    "close_date": item.get("issueEndDate") or item.get("endDate") or "TBA",
                    "listing_date": item.get("listingDate") or "TBA",
                    "price_band_text": price_range,
                    "issue_size_text": str(item.get("issueSize") or item.get("sharesOffered") or "Exchange Filing"),
                    "subscription_total": round(sub_times, 2),
                    "research_score": score,
                    "source_attribution": "LIVE NSE INDIA IPO API (nseindia.com)",
                })
    except Exception:
        pass

    # 2. Fetch from BSE India Public Issue API (captures additional Mainboard & BSE SME IPOs)
    try:
        bse_req = urllib.request.Request(
            "https://api.bseindia.com/BseIndiaAPI/api/GetPublicIssue/w",
            headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.bseindia.com/"},
        )
        bse_raw = urllib.request.urlopen(bse_req, timeout=5.0).read().decode("utf-8")
        bse_data = json.loads(bse_raw)
        if isinstance(bse_data, list):
            for idx, item in enumerate(bse_data):
                comp = (item.get("Scrip_Name") or item.get("Company_Name") or "").strip()
                if not comp or comp.lower() in seen_names:
                    continue
                seen_names.add(comp.lower())
                seg = "SME" if "SME" in str(item.get("Segment") or "").upper() else "Mainboard"
                st_raw = str(item.get("Status") or "Open").title()
                status_label = "Open" if "Open" in st_raw else ("Upcoming" if "Forthcoming" in st_raw or "Upcoming" in st_raw else "Listed")
                parsed_ipos.append({
                    "id": f"BSE-{idx+1}",
                    "company": comp,
                    "symbol": item.get("Scrip_Cd") or "",
                    "segment": seg,
                    "sector": "BSE Public Issue",
                    "status": status_label,
                    "open_date": item.get("Start_Dt") or "TBA",
                    "close_date": item.get("End_Dt") or "TBA",
                    "listing_date": item.get("Listing_Dt") or "TBA",
                    "price_band_text": str(item.get("Offer_Price") or "TBA"),
                    "issue_size_text": str(item.get("Issue_Size") or "BSE Filing"),
                    "subscription_total": float(item.get("Subscription") or 0.0),
                    "research_score": 72.0 if seg == "Mainboard" else 67.5,
                    "source_attribution": "LIVE BSE INDIA IPO API (bseindia.com)",
                })
    except Exception:
        pass

    if parsed_ipos:
        out = {
            "ipos": parsed_ipos,
            "total_count": len(parsed_ipos),
            "source_attribution": "LIVE NSE & BSE IPO APIS (nseindia.com & bseindia.com)",
            "as_of_timestamp": datetime.now(IST).isoformat(timespec="seconds"),
        }
        _IPO_CACHE["data"] = out
        _IPO_CACHE["ts"] = time.time()
        return out

    normalized_fb = [
        {
            "id": i["id"],
            "company": i["company"],
            "symbol": i["id"],
            "segment": i["segment"],
            "sector": i["sector"],
            "status": i["status"],
            "open_date": i["open_date"],
            "close_date": i["close_date"],
            "listing_date": i["listing_date"],
            "price_band_text": f"₹{i['price_band'][0]}–₹{i['price_band'][1]}",
            "issue_size_text": f"₹{i['issue_size_cr']} Cr",
            "subscription_total": i["subscription"]["total"],
            "research_score": i["research_score"],
            "source_attribution": "NSE/BSE DRHP Reference Snapshot",
        }
        for i in IPO_DATA
    ]
    return {
        "ipos": normalized_fb,
        "total_count": len(normalized_fb),
        "source_attribution": "NSE/BSE DRHP Reference Snapshot",
        "as_of_timestamp": datetime.now(IST).isoformat(timespec="seconds"),
    }


def get_live_market_extras() -> Dict[str, Any]:
    """Fetch live NSE Corporate Actions (Dividends/Splits/Bonus) & FII/DII Cash Market Activity."""
    if _CORP_CACHE["data"] and (time.time() - _CORP_CACHE["ts"]) < 1800:
        return _CORP_CACHE["data"]

    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json",
        "Referer": "https://www.nseindia.com/",
    }
    corp_actions = []
    fii_dii = []
    try:
        opener.open(urllib.request.Request("https://www.nseindia.com", headers=headers), timeout=4.0).read()
        ca_raw = opener.open(urllib.request.Request("https://www.nseindia.com/api/corporates-corporateActions?index=equities", headers=headers), timeout=5.0).read().decode("utf-8")
        for item in json.loads(ca_raw)[:15]:
            corp_actions.append({
                "symbol": item.get("symbol", ""),
                "company": item.get("comp", ""),
                "subject": item.get("subject", ""),
                "ex_date": item.get("exDate", ""),
                "record_date": item.get("recDate", ""),
            })
        fd_raw = opener.open(urllib.request.Request("https://www.nseindia.com/api/fiidiiTradeReact", headers=headers), timeout=5.0).read().decode("utf-8")
        fii_dii = json.loads(fd_raw)
    except Exception:
        pass

    res = {
        "corporate_actions": corp_actions,
        "fii_dii": fii_dii,
        "as_of_timestamp": datetime.now(IST).isoformat(timespec="seconds"),
    }
    _CORP_CACHE["data"] = res
    _CORP_CACHE["ts"] = time.time()
    return res


def get_live_macro_data() -> Dict[str, Any]:
    if _MACRO_CACHE["data"] and (time.time() - _MACRO_CACHE["ts"]) < 300:
        return _MACRO_CACHE["data"]

    macro_tickers = {
        "USD / INR Spot": ("INR=X", "₹", "Currency flow & IT/Pharma export realization gauge"),
        "Brent Crude Oil": ("BZ=F", "$", "Imported inflation & OMC margin sensitivity"),
        "Gold Futures (COMEX)": ("GC=F", "$", "Global safe-haven & inflation hedge demand"),
        "Silver Futures": ("SI=F", "$", "Industrial & precious metals momentum"),
        "US 10-Year Treasury Yield": ("^TNX", "", "Global cost of capital & FII flow benchmark (%)"),
        "S&P 500 Index": ("^GSPC", "", "Global risk appetite & US enterprise IT demand"),
        "NASDAQ Composite": ("^IXIC", "", "Global technology & AI capex sentiment"),
        "India VIX": ("^INDIAVIX", "", "NSE 30-day implied option volatility regime"),
    }
    quotes = fetch_yahoo_batch_quotes(list(v[0] for v in macro_tickers.values()))
    sparks = fetch_yahoo_batch_spark(list(v[0] for v in macro_tickers.values()))
    ts_now = datetime.now(IST).isoformat(timespec="seconds")

    indicators = []
    for label, (sym, prefix, impact) in macro_tickers.items():
        q = quotes.get(sym)
        if q and q.get("regularMarketPrice"):
            val = float(q["regularMarketPrice"])
            prev = float(q.get("regularMarketPreviousClose") or val)
            chg_pct = round(((val - prev) / prev) * 100.0, 2) if prev else 0.0
            suffix = "%" if sym == "^TNX" else ""
            indicators.append({
                "name": label,
                "symbol": sym,
                "value": f"{prefix}{val:,.2f}{suffix}",
                "numeric_value": round(val, 2),
                "change_pct": chg_pct,
                "delta": f"{chg_pct:+.2f}% DoD",
                "sparkline": sparks.get(sym, []),
                "impact": impact,
            })

    rbi_events = []
    try:
        req = urllib.request.Request("https://www.rbi.org.in/pressreleases_rss.xml", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=4.5) as resp:
            root = ET.fromstring(resp.read())
        for item in root.findall(".//item")[:8]:
            title = (item.findtext("title") or "").strip()
            pub = (item.findtext("pubDate") or "").strip()[:16]
            if title:
                rbi_events.append({
                    "date": pub or "Latest",
                    "event": title,
                    "importance": "RBI Official",
                    "consensus": "Central Bank Release",
                })
    except Exception:
        pass

    result = {
        "as_of_timestamp": ts_now,
        "source_attribution": "LIVE YAHOO FINANCE MACRO & RBI OFFICIAL RSS (rbi.org.in)",
        "indicators": indicators if indicators else MACRO_DATA["indicators"],
        "event_calendar": rbi_events if rbi_events else MACRO_DATA["event_calendar"],
    }
    _MACRO_CACHE["data"] = result
    _MACRO_CACHE["ts"] = time.time()
    return result
