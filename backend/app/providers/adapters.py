import json
import math
import urllib.request
from abc import ABC, abstractmethod
from datetime import datetime, timedelta
from typing import Any, Dict, List
from app.core.config import settings

SNAPSHOT_TIMESTAMP = "2026-12-04T15:30:00+05:30"
SOURCE_LABEL = "DEV SAMPLE SNAPSHOT (NSE/BSE & RBI Reference Dataset — Not Live Feed)"


class MarketDataProvider(ABC):
    provider_name: str = "base"

    @abstractmethod
    def get_indices(self) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def get_stocks(self) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def get_ohlcv(self, symbol: str, timeframe: str = "1D") -> List[Dict[str, Any]]:
        pass


def _generate_deterministic_ohlcv(
    symbol: str,
    end_price: float,
    volatility: float = 0.015,
    drift: float = 0.0006,
    days: int = 252,
    base_volume: int = 4_500_000,
) -> List[Dict[str, Any]]:
    seed = sum(ord(c) * (idx + 1) for idx, c in enumerate(symbol))
    raw_returns = []
    for i in range(days):
        x1 = math.sin(seed * 0.13 + i * 0.47) * 0.55
        x2 = math.cos(seed * 0.07 + i * 0.19) * 0.35
        x3 = math.sin(i * 0.05 + seed * 0.03) * 0.25
        raw_returns.append(drift + volatility * (x1 + x2 + x3))

    prices = [100.0]
    for r in raw_returns[:-1]:
        prices.append(prices[-1] * math.exp(r))

    scale = end_price / prices[-1]
    closes = [round(p * scale, 2) for p in prices]
    closes[-1] = round(end_price, 2)

    start_date = datetime(2026, 12, 4) - timedelta(days=int(days * 1.43))
    candles = []
    cur_date = start_date
    idx = 0
    while idx < days:
        if cur_date.weekday() < 5:
            c = closes[idx]
            prev_c = closes[idx - 1] if idx > 0 else round(c * (1 - drift), 2)
            spread = abs(math.sin(seed + idx * 0.7)) * volatility * c * 1.15 + c * 0.003
            o = round(prev_c + (c - prev_c) * 0.25, 2)
            h = round(max(o, c) + spread * 0.65, 2)
            l = round(min(o, c) - spread * 0.60, 2)
            vol_mult = 0.75 + abs(math.cos(seed * 0.2 + idx * 0.35)) * 1.15
            candles.append({
                "ts": cur_date.strftime("%Y-%m-%d"),
                "open": o,
                "high": h,
                "low": l,
                "close": c,
                "volume": int(base_volume * vol_mult),
            })
            idx += 1
        cur_date += timedelta(days=1)
    return candles


def _make_stock(
    symbol: str, bse: str, isin: str, name: str, sector: str, industry: str,
    mcap: int, cap_cat: str, price: float, prev: float, vol: int, deliv: float,
    beta: float, sigma: float, drift: float, pe: float, fpe: float, pb: float,
    ev_eb: float, peg: float, div_y: float, roe: float, roce: float, roa: float,
    de: float, ic: float, cr: float, gm: float, om: float, nm: float,
    rev_g: float, eps_g: float, fcf: int, prom: float, fii: float, dii: float,
    dcf: float, rev_base: int, ebitda_base: int, pat_base: int, eps_base: float
) -> Dict[str, Any]:
    chg_pct = round(((price - prev) / prev) * 100.0, 2)
    hist = []
    for idx, yr in enumerate(["FY22", "FY23", "FY24", "FY25", "FY26E"]):
        mult = (1 + rev_g / 100.0) ** (idx - 2)
        emult = (1 + eps_g / 100.0) ** (idx - 2)
        hist.append({
            "year": yr,
            "revenue": int(rev_base * mult),
            "ebitda": int(ebitda_base * mult),
            "pat": int(pat_base * emult),
            "eps": round(eps_base * emult, 1),
            "roe": round(roe * (0.92 + idx * 0.025), 1),
            "de": round(max(0.01, de * (1.06 - idx * 0.02)), 2),
        })
    return {
        "symbol": symbol,
        "bse_code": bse,
        "isin": isin,
        "name": name,
        "sector": sector,
        "industry": industry,
        "market_cap_cr": mcap,
        "cap_category": cap_cat,
        "last_price": price,
        "prev_close": prev,
        "day_change_pct": chg_pct,
        "volume": vol,
        "delivery_pct": deliv,
        "beta": beta,
        "volatility": sigma,
        "drift": drift,
        "fundamentals": {
            "pe": pe, "forward_pe": fpe, "pb": pb, "ev_ebitda": ev_eb, "peg": peg,
            "dividend_yield": div_y, "roe": roe, "roce": roce, "roa": roa,
            "debt_to_equity": de, "interest_coverage": ic, "current_ratio": cr,
            "gross_margin": gm, "operating_margin": om, "net_margin": nm,
            "revenue_growth_3y": rev_g, "eps_growth_3y": eps_g, "fcf_cr": fcf,
            "promoter_holding": prom, "fii_holding": fii, "dii_holding": dii,
            "intrinsic_value_dcf": dcf,
            "history": hist,
        },
    }


STOCK_MASTER: List[Dict[str, Any]] = [
    _make_stock("RELIANCE", "500325", "INE002A01018", "Reliance Industries Ltd.", "Energy & Conglomerate", "Refining, Telecom & Retail", 1984500, "Large Cap", 1468.40, 1456.90, 9420500, 54.2, 1.04, 0.014, 0.0005, 24.8, 21.6, 2.35, 13.4, 1.55, 0.38, 9.8, 11.4, 4.9, 0.41, 6.8, 1.18, 34.2, 17.6, 8.4, 13.2, 14.8, 38400, 50.3, 21.8, 16.9, 1615.0, 901064, 162233, 69621, 51.4),
    _make_stock("HDFCBANK", "500180", "INE040A01034", "HDFC Bank Ltd.", "Financial Services", "Private Sector Bank", 1348200, "Large Cap", 1768.50, 1749.20, 14850200, 61.5, 0.96, 0.012, 0.0007, 19.4, 17.1, 2.75, 12.1, 1.18, 1.12, 15.8, 7.6, 1.92, 1.15, 2.4, 1.09, 56.4, 38.2, 22.8, 18.4, 16.4, 52100, 0.0, 47.8, 34.6, 1980.0, 283649, 94387, 60812, 80.2),
    _make_stock("ICICIBANK", "532174", "INE090A01021", "ICICI Bank Ltd.", "Financial Services", "Private Sector Bank", 942600, "Large Cap", 1338.20, 1321.40, 11240300, 64.1, 0.98, 0.013, 0.0009, 18.8, 16.6, 3.25, 11.8, 1.05, 0.78, 18.2, 8.1, 2.34, 1.04, 2.7, 1.14, 58.1, 41.0, 25.4, 17.9, 19.2, 44800, 0.0, 45.2, 37.9, 1495.0, 159516, 58130, 40888, 58.4),
    _make_stock("TCS", "532540", "INE467B01029", "Tata Consultancy Services Ltd.", "Information Technology", "IT Consulting & Software", 918800, "Large Cap", 2539.50, 2493.60, 3890100, 58.9, 0.81, 0.012, 0.0004, 25.6, 23.1, 11.4, 18.2, 2.15, 1.92, 51.4, 64.2, 31.8, 0.08, 82.0, 2.56, 41.8, 25.1, 19.4, 9.8, 11.4, 45200, 71.8, 12.6, 10.8, 2740.0, 240893, 64296, 45908, 125.9),
    _make_stock("HCLTECH", "532281", "INE860A01027", "HCL Technologies Ltd.", "Information Technology", "IT Services & Engineering", 385100, "Large Cap", 1419.30, 1359.90, 6420800, 53.4, 0.86, 0.015, 0.0008, 22.4, 19.9, 5.6, 14.8, 1.58, 3.45, 24.6, 30.8, 16.5, 0.07, 44.5, 2.42, 36.5, 18.6, 14.3, 11.6, 13.8, 21400, 60.8, 19.1, 15.2, 1560.0, 109913, 24198, 15702, 57.9),
    _make_stock("INFY", "500209", "INE009A01021", "Infosys Ltd.", "Information Technology", "IT Consulting & Digital", 642300, "Large Cap", 1546.80, 1528.10, 5810400, 57.6, 0.89, 0.014, 0.0005, 23.9, 21.3, 7.4, 16.5, 1.85, 2.38, 31.8, 40.4, 20.1, 0.09, 68.0, 2.31, 31.4, 21.2, 16.9, 10.4, 12.1, 28900, 14.7, 33.9, 36.4, 1690.0, 153670, 36425, 26233, 63.4),
    _make_stock("AXISBANK", "532215", "INE238A01034", "Axis Bank Ltd.", "Financial Services", "Private Sector Bank", 451200, "Large Cap", 1456.80, 1421.00, 9108000, 52.8, 1.08, 0.016, 0.0008, 15.6, 13.8, 2.45, 10.2, 0.92, 0.14, 16.9, 7.4, 1.84, 1.28, 2.3, 1.07, 53.8, 36.4, 21.6, 19.2, 21.4, 24100, 8.2, 52.4, 30.1, 1640.0, 131810, 37123, 24861, 80.7),
    _make_stock("KOTAKBANK", "500247", "INE237A01028", "Kotak Mahindra Bank Ltd.", "Financial Services", "Private Sector Bank", 421800, "Large Cap", 2122.40, 2071.85, 4340200, 59.3, 0.91, 0.013, 0.0005, 19.8, 17.5, 2.85, 12.6, 1.34, 0.10, 14.9, 7.8, 2.38, 0.85, 3.1, 1.19, 60.2, 42.1, 26.8, 16.5, 15.2, 21900, 25.9, 36.8, 24.5, 2340.0, 94274, 25836, 18213, 91.6),
    _make_stock("SBIN", "500112", "INE062A01020", "State Bank of India", "Financial Services", "Public Sector Bank", 758400, "Large Cap", 849.60, 836.20, 16420100, 54.6, 1.12, 0.016, 0.0008, 11.4, 10.2, 1.85, 8.4, 0.76, 1.62, 17.4, 7.2, 1.12, 1.45, 2.1, 1.06, 48.2, 31.5, 16.8, 15.6, 18.4, 34200, 57.5, 11.2, 24.6, 945.0, 439188, 112400, 61077, 68.4),
    _make_stock("BAJFINANCE", "500034", "INE296A01024", "Bajaj Finance Ltd.", "Financial Services", "Consumer Finance NBFC", 428600, "Large Cap", 6924.00, 7123.45, 1840200, 48.2, 1.18, 0.017, 0.0003, 26.4, 21.8, 4.9, 15.4, 1.21, 0.52, 20.4, 11.8, 4.4, 3.65, 2.1, 1.42, 68.4, 46.2, 26.4, 24.8, 21.6, 14200, 54.7, 20.6, 15.1, 7680.0, 54969, 38038, 14451, 236.8),
    _make_stock("LT", "500510", "INE018A01030", "Larsen & Toubro Ltd.", "Capital Goods & Infra", "Engineering & Construction", 514800, "Large Cap", 3745.60, 3718.20, 2150400, 63.7, 1.02, 0.014, 0.0008, 31.4, 26.8, 5.4, 19.6, 1.62, 0.82, 16.4, 14.8, 5.2, 1.18, 5.9, 1.24, 29.8, 11.2, 6.4, 15.8, 18.6, 16800, 0.0, 23.4, 39.8, 4020.0, 221113, 23494, 13059, 94.9),
    _make_stock("BHARTIARTL", "532454", "INE397D01024", "Bharti Airtel Ltd.", "Telecom", "Telecom Services", 964200, "Large Cap", 1688.90, 1672.30, 4890200, 66.2, 0.84, 0.013, 0.0009, 42.5, 31.2, 8.9, 12.8, 1.44, 0.47, 18.6, 14.2, 5.4, 1.85, 3.4, 0.68, 64.5, 52.8, 11.4, 14.6, 29.4, 29400, 53.1, 24.6, 17.8, 1845.0, 149982, 78292, 14800, 25.9),
    _make_stock("SUNPHARMA", "524715", "INE044A01036", "Sun Pharmaceutical Industries Ltd.", "Healthcare & Pharma", "Pharmaceuticals", 438900, "Large Cap", 1829.40, 1814.90, 1980400, 62.1, 0.64, 0.011, 0.0007, 34.2, 29.8, 6.1, 23.4, 1.79, 0.76, 17.8, 20.6, 13.4, 0.05, 42.0, 2.68, 77.8, 27.4, 20.8, 12.4, 17.2, 11200, 54.5, 17.9, 18.8, 1940.0, 48497, 13023, 9576, 39.9),
    _make_stock("CIPLA", "500087", "INE059A01026", "Cipla Ltd.", "Healthcare & Pharma", "Pharmaceuticals", 124600, "Large Cap", 1542.80, 1529.40, 1640200, 59.4, 0.62, 0.012, 0.0006, 26.8, 23.4, 4.3, 17.2, 1.54, 0.84, 16.5, 21.2, 13.8, 0.03, 56.0, 3.12, 66.4, 24.8, 16.2, 10.8, 15.4, 4850, 31.6, 27.4, 24.1, 1680.0, 25774, 6291, 4121, 51.1),
    _make_stock("DRREDDY", "500124", "INE089A01031", "Dr. Reddy's Laboratories Ltd.", "Healthcare & Pharma", "Pharmaceuticals", 106800, "Large Cap", 1278.50, 1269.10, 1420800, 58.1, 0.66, 0.012, 0.0005, 19.6, 18.1, 3.6, 13.1, 1.48, 0.62, 19.4, 24.1, 14.9, 0.06, 38.0, 2.54, 58.9, 28.2, 19.8, 11.9, 14.2, 4620, 26.6, 28.9, 23.4, 1410.0, 27916, 7840, 5568, 66.8),
    _make_stock("M&M", "500520", "INE101A01026", "Mahindra & Mahindra Ltd.", "Automobiles", "Passenger & Farm Vehicles", 378400, "Large Cap", 3042.50, 3012.00, 2740300, 57.4, 1.06, 0.015, 0.0009, 27.8, 23.6, 5.1, 16.9, 1.32, 0.72, 18.9, 16.2, 7.1, 1.42, 8.4, 1.35, 38.4, 14.8, 9.2, 16.9, 21.0, 12400, 18.5, 41.2, 26.8, 3320.0, 139078, 24892, 11269, 93.9),
    _make_stock("MARUTI", "532500", "INE585B01010", "Maruti Suzuki India Ltd.", "Automobiles", "Passenger Vehicles", 368900, "Large Cap", 11734.00, 11640.50, 542100, 61.8, 0.88, 0.013, 0.0005, 25.4, 22.1, 4.2, 16.4, 1.45, 1.06, 16.8, 21.4, 12.6, 0.01, 95.0, 1.28, 29.6, 12.6, 9.4, 14.2, 17.5, 11800, 58.2, 19.4, 17.6, 12650.0, 140933, 18450, 13209, 420.1),
    _make_stock("TATAMOTORS", "500570", "INE155A01022", "Tata Motors Ltd.", "Automobiles", "Commercial, PV & JLR", 304200, "Large Cap", 826.40, 834.90, 11850400, 46.8, 1.24, 0.018, 0.0004, 11.8, 10.9, 3.1, 6.2, 0.88, 0.73, 27.4, 18.9, 7.8, 0.96, 4.8, 0.98, 37.8, 13.6, 7.2, 15.4, 18.2, 19400, 46.4, 18.1, 16.9, 930.0, 437928, 59538, 31399, 85.3),
    _make_stock("ITC", "500875", "INE154A01025", "ITC Ltd.", "FMCG", "Consumer Goods & Agribusiness", 598400, "Large Cap", 478.60, 475.10, 12850400, 65.4, 0.68, 0.010, 0.0004, 27.4, 24.9, 7.9, 20.1, 2.38, 2.95, 29.2, 37.8, 22.4, 0.01, 310.0, 2.84, 58.6, 36.8, 27.9, 9.4, 11.5, 18600, 0.0, 40.5, 43.8, 512.0, 70881, 26196, 20459, 16.4),
    _make_stock("HINDUNILVR", "500696", "INE030A01027", "Hindustan Unilever Ltd.", "FMCG", "Personal & Home Care", 578200, "Large Cap", 2461.20, 2448.00, 1820400, 64.9, 0.58, 0.011, 0.0003, 54.2, 48.6, 11.2, 37.4, 4.10, 1.71, 20.4, 27.2, 14.1, 0.02, 140.0, 1.42, 51.8, 23.6, 16.8, 7.4, 9.2, 10400, 61.9, 12.4, 13.8, 2540.0, 61896, 14659, 10282, 43.8),
    _make_stock("NESTLEIND", "500790", "INE239A01024", "Nestle India Ltd.", "FMCG", "Packaged Foods & Nutrition", 224800, "Large Cap", 2331.80, 2318.40, 890400, 62.4, 0.56, 0.011, 0.0004, 68.4, 59.2, 58.4, 44.8, 4.65, 1.18, 86.4, 108.2, 34.2, 0.09, 62.0, 1.18, 56.4, 24.2, 16.4, 11.2, 13.6, 3200, 62.8, 11.8, 9.6, 2380.0, 19563, 4742, 3196, 33.1),
    _make_stock("NTPC", "532555", "INE733E01010", "NTPC Ltd.", "Power & Utilities", "Power Generation & Renewables", 362800, "Large Cap", 374.20, 371.40, 11420600, 56.8, 0.94, 0.014, 0.0007, 16.8, 14.9, 2.15, 10.6, 1.28, 2.14, 13.4, 10.8, 4.6, 1.46, 3.2, 1.04, 42.1, 29.4, 11.8, 11.9, 13.1, 15900, 51.1, 18.2, 26.9, 418.0, 178501, 51093, 21332, 22.0),
    _make_stock("POWERGRID", "532898", "INE752E01010", "Power Grid Corporation of India Ltd.", "Power & Utilities", "Power Transmission Grid", 298400, "Large Cap", 320.85, 317.90, 9840200, 60.2, 0.82, 0.013, 0.0006, 18.4, 16.8, 3.35, 10.4, 1.72, 3.51, 18.6, 13.2, 6.4, 1.38, 3.6, 0.96, 86.2, 84.1, 33.8, 8.6, 9.8, 18200, 51.3, 28.4, 16.2, 348.0, 45843, 39812, 15573, 16.7),
    _make_stock("ONGC", "500312", "INE213A01029", "Oil & Natural Gas Corporation Ltd.", "Energy & Conglomerate", "Upstream Oil & Gas", 338600, "Large Cap", 269.15, 272.40, 14210500, 51.2, 1.08, 0.016, 0.0004, 7.6, 7.2, 1.02, 4.4, 0.82, 4.55, 14.2, 15.8, 7.9, 0.42, 11.2, 1.15, 44.6, 18.2, 8.9, 9.4, 10.2, 24600, 58.9, 8.4, 19.6, 305.0, 643037, 116400, 49221, 39.1),
    _make_stock("TATASTEEL", "500470", "INE081A01020", "Tata Steel Ltd.", "Metals & Mining", "Integrated Steel", 189400, "Large Cap", 151.80, 153.20, 28410600, 44.8, 1.28, 0.018, 0.0004, 21.2, 14.8, 2.04, 9.2, 1.12, 2.37, 9.4, 11.2, 3.8, 0.88, 3.9, 0.94, 41.2, 10.8, 3.9, 8.8, 14.5, 7400, 33.2, 19.8, 23.4, 168.0, 229171, 23400, 8400, 6.7),
    _make_stock("HINDALCO", "500440", "INE038A01020", "Hindalco Industries Ltd.", "Metals & Mining", "Aluminium & Copper", 148200, "Large Cap", 659.40, 651.80, 5420800, 53.6, 1.19, 0.017, 0.0006, 12.6, 11.2, 1.38, 6.8, 0.94, 0.53, 11.4, 12.6, 5.4, 0.52, 6.4, 1.48, 34.8, 11.9, 5.2, 10.2, 13.8, 8900, 34.6, 26.8, 24.9, 735.0, 215962, 25728, 10155, 45.2),
    _make_stock("ULTRACEMCO", "532538", "INE481G01011", "UltraTech Cement Ltd.", "Materials & Cement", "Cement & Building Materials", 324900, "Large Cap", 11254.00, 11590.10, 642100, 51.4, 0.92, 0.015, 0.0004, 39.8, 32.4, 5.1, 21.6, 2.04, 0.62, 13.2, 15.1, 7.6, 0.18, 11.4, 1.12, 44.8, 18.4, 10.2, 12.1, 14.6, 8900, 60.0, 17.8, 14.6, 11680.0, 70908, 12969, 7005, 242.6),
    _make_stock("ASIANPAINT", "500820", "INE021A01026", "Asian Paints Ltd.", "Consumer Discretionary", "Decorative & Industrial Paints", 242600, "Large Cap", 2529.40, 2544.10, 1490200, 56.2, 0.74, 0.013, 0.0003, 48.6, 44.2, 12.8, 31.4, 3.65, 1.32, 27.8, 34.2, 18.6, 0.12, 34.0, 2.14, 43.4, 21.2, 15.4, 8.9, 10.4, 4900, 52.6, 15.4, 12.8, 2590.0, 35495, 7585, 5460, 56.9),
    _make_stock("TITAN", "500114", "INE280A01028", "Titan Company Ltd.", "Consumer Discretionary", "Jewellery, Watches & Eyewear", 312400, "Large Cap", 3518.60, 3482.20, 1320500, 58.7, 0.86, 0.014, 0.0007, 78.4, 62.5, 28.4, 48.2, 3.42, 0.31, 36.2, 24.8, 11.8, 0.84, 7.8, 1.62, 22.8, 10.6, 6.8, 19.4, 21.8, 3600, 52.9, 18.4, 11.2, 3690.0, 51084, 5292, 3496, 39.4),
    _make_stock("ADANIPORTS", "532921", "INE742F01042", "Adani Ports and Special Economic Zone Ltd.", "Capital Goods & Infra", "Ports & Logistics", 284600, "Large Cap", 1317.50, 1298.40, 4120800, 55.9, 1.16, 0.017, 0.0008, 28.2, 23.8, 5.2, 16.8, 1.24, 0.46, 18.4, 13.8, 7.4, 0.86, 4.9, 1.38, 71.2, 59.4, 31.2, 18.6, 22.4, 9800, 65.9, 14.8, 12.4, 1465.0, 26711, 15864, 8104, 37.5),
]


INDICES_DATA: List[Dict[str, Any]] = [
    {"symbol": "NIFTY 50", "value": 25698.90, "change": 50.40, "change_pct": 0.20, "open": 25640.15, "high": 25764.80, "low": 25582.10, "pe": 22.6, "pb": 3.64},
    {"symbol": "SENSEX", "value": 83796.94, "change": 429.57, "change_pct": 0.52, "open": 83412.00, "high": 83945.20, "low": 83290.50, "pe": 23.1, "pb": 3.82},
    {"symbol": "NIFTY BANK", "value": 55412.60, "change": 812.35, "change_pct": 1.49, "open": 54680.00, "high": 55590.40, "low": 54595.10, "pe": 16.4, "pb": 2.68},
    {"symbol": "NIFTY IT", "value": 43180.25, "change": 645.10, "change_pct": 1.52, "open": 42590.00, "high": 43310.80, "low": 42510.20, "pe": 28.4, "pb": 8.12},
    {"symbol": "NIFTY NEXT 50", "value": 72840.15, "change": -118.40, "change_pct": -0.16, "open": 72980.00, "high": 73120.50, "low": 72610.00, "pe": 25.9, "pb": 4.45},
    {"symbol": "NIFTY MIDCAP 100", "value": 62037.35, "change": -11.45, "change_pct": -0.02, "open": 62095.00, "high": 62280.10, "low": 61840.25, "pe": 31.2, "pb": 4.92},
    {"symbol": "NIFTY SMALLCAP 100", "value": 19718.60, "change": -39.40, "change_pct": -0.20, "open": 19772.00, "high": 19845.30, "low": 19612.80, "pe": 29.8, "pb": 4.18},
    {"symbol": "INDIA VIX", "value": 13.85, "change": -0.42, "change_pct": -2.94, "open": 14.30, "high": 14.68, "low": 13.62, "pe": None, "pb": None},
]


class DevSampleProvider(MarketDataProvider):
    provider_name = "DevSampleProvider"

    def __init__(self):
        self._ohlcv_cache: Dict[str, List[Dict[str, Any]]] = {}
        for s in STOCK_MASTER:
            self._ohlcv_cache[s["symbol"]] = _generate_deterministic_ohlcv(
                symbol=s["symbol"],
                end_price=s["last_price"],
                volatility=s["volatility"],
                drift=s["drift"],
                days=252,
                base_volume=s["volume"],
            )

    def get_indices(self) -> List[Dict[str, Any]]:
        return [{**idx, "source_attribution": SOURCE_LABEL, "as_of_timestamp": SNAPSHOT_TIMESTAMP} for idx in INDICES_DATA]

    def get_stocks(self) -> List[Dict[str, Any]]:
        return [{**s, "source_attribution": SOURCE_LABEL, "as_of_timestamp": SNAPSHOT_TIMESTAMP} for s in STOCK_MASTER]

    def get_ohlcv(self, symbol: str, timeframe: str = "1D") -> List[Dict[str, Any]]:
        sym = symbol.upper()
        daily = self._ohlcv_cache.get(sym)
        if not daily:
            return []
        if timeframe == "1W":
            return [
                {
                    "ts": daily[i:i+5][-1]["ts"],
                    "open": daily[i:i+5][0]["open"],
                    "high": max(c["high"] for c in daily[i:i+5]),
                    "low": min(c["low"] for c in daily[i:i+5]),
                    "close": daily[i:i+5][-1]["close"],
                    "volume": sum(c["volume"] for c in daily[i:i+5]),
                }
                for i in range(0, len(daily), 5)
            ]
        if timeframe == "1M":
            return [
                {
                    "ts": daily[i:i+21][-1]["ts"],
                    "open": daily[i:i+21][0]["open"],
                    "high": max(c["high"] for c in daily[i:i+21]),
                    "low": min(c["low"] for c in daily[i:i+21]),
                    "close": daily[i:i+21][-1]["close"],
                    "volume": sum(c["volume"] for c in daily[i:i+21]),
                }
                for i in range(0, len(daily), 21)
            ]
        return daily


class TwelveDataProvider(MarketDataProvider):
    provider_name = "TwelveDataProvider"

    def __init__(self, api_key: str, fallback: DevSampleProvider):
        self.api_key = api_key
        self.fallback = fallback

    def get_indices(self) -> List[Dict[str, Any]]:
        return self.fallback.get_indices()

    def get_stocks(self) -> List[Dict[str, Any]]:
        return self.fallback.get_stocks()

    def get_ohlcv(self, symbol: str, timeframe: str = "1D") -> List[Dict[str, Any]]:
        if not self.api_key:
            return self.fallback.get_ohlcv(symbol, timeframe)
        try:
            interval_map = {"5m": "5min", "15m": "15min", "30m": "30min", "1h": "1h", "1D": "1day", "1W": "1week", "1M": "1month"}
            url = f"https://api.twelvedata.com/time_series?symbol={symbol}.NSE&interval={interval_map.get(timeframe, '1day')}&outputsize=252&apikey={self.api_key}"
            with urllib.request.urlopen(url, timeout=8.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            if "values" in data:
                return [
                    {
                        "ts": v["datetime"],
                        "open": float(v["open"]),
                        "high": float(v["high"]),
                        "low": float(v["low"]),
                        "close": float(v["close"]),
                        "volume": int(float(v.get("volume", 0))),
                    }
                    for v in reversed(data["values"])
                ]
        except Exception:
            pass
        return self.fallback.get_ohlcv(symbol, timeframe)


_dev_provider = DevSampleProvider()


_live_nse_singleton = None


def get_active_provider() -> MarketDataProvider:
    global _live_nse_singleton
    if settings.DATA_MODE == "live" and settings.TWELVE_DATA_API_KEY:
        return TwelveDataProvider(settings.TWELVE_DATA_API_KEY, _dev_provider)
    if settings.DATA_MODE == "live":
        if _live_nse_singleton is None:
            from app.providers.live_nse import LiveNSEMarketProvider
            _live_nse_singleton = LiveNSEMarketProvider(_dev_provider)
        return _live_nse_singleton
    return _dev_provider
