import json
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional
from app.providers.adapters import MarketDataProvider, DevSampleProvider

IST = timezone(timedelta(hours=5, minutes=30))

YAHOO_INDEX_SYMBOLS = {
    "NIFTY 50": "^NSEI",
    "SENSEX": "^BSESN",
    "NIFTY BANK": "^NSEBANK",
    "NIFTY IT": "^CNXIT",
    "NIFTY NEXT 50": "^NSMIDCP",
    "NIFTY MIDCAP 100": "NIFTY_MIDCAP_100.NS",
    "NIFTY SMALLCAP 100": "^CNXSC",
    "INDIA VIX": "^INDIAVIX",
}


def _now_ist() -> str:
    return datetime.now(IST).isoformat(timespec="seconds")


def _fetch_yahoo_chart(ticker: str, range_str: str = "1y", interval: str = "1d") -> Optional[Dict[str, Any]]:
    encoded = urllib.parse.quote(ticker, safe="")
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{encoded}?range={range_str}&interval={interval}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"},
    )
    try:
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        result = payload.get("chart", {}).get("result")
        if result and len(result) > 0:
            return result[0]
    except Exception:
        return None
    return None


class LiveNSEMarketProvider(MarketDataProvider):
    """Fetches real-time / 15-min delayed NSE & BSE quotes and OHLCV candles concurrently with 60s TTL cache."""
    provider_name = "LiveNSEMarketProvider (Yahoo Finance NSE/BSE Feed)"

    def __init__(self, fallback: DevSampleProvider, ttl_seconds: int = 60):
        self.fallback = fallback
        self.ttl_seconds = ttl_seconds
        self._cache: Dict[str, Any] = {}
        self._cache_ts: Dict[str, float] = {}

    def _is_fresh(self, key: str) -> bool:
        return key in self._cache and (time.time() - self._cache_ts.get(key, 0.0)) < self.ttl_seconds

    def get_indices(self) -> List[Dict[str, Any]]:
        if self._is_fresh("indices"):
            return self._cache["indices"]

        base_indices = self.fallback.get_indices()
        ts_now = _now_ist()

        def fetch_one_index(idx: Dict[str, Any]) -> Dict[str, Any]:
            y_sym = YAHOO_INDEX_SYMBOLS.get(idx["symbol"])
            chart = _fetch_yahoo_chart(y_sym, range_str="5d", interval="1d") if y_sym else None
            if chart and "meta" in chart:
                meta = chart["meta"]
                price = float(meta.get("regularMarketPrice") or idx["value"])
                fallback_prev = idx.get("prev_close", price)
                prev = float(meta.get("chartPreviousClose") or meta.get("previousClose") or fallback_prev)
                chg = round(price - prev, 2)
                chg_pct = round((chg / prev) * 100.0, 2) if prev else idx["change_pct"]
                return {
                    **idx,
                    "value": round(price, 2),
                    "change": chg,
                    "change_pct": chg_pct,
                    "high": round(float(meta.get("regularMarketDayHigh") or price), 2),
                    "low": round(float(meta.get("regularMarketDayLow") or price), 2),
                    "source_attribution": "LIVE NSE/BSE FEED (Yahoo Finance Market Data)",
                    "as_of_timestamp": ts_now,
                }
            return {
                **idx,
                "source_attribution": "HYBRID FALLBACK (Exchange Snapshot)",
                "as_of_timestamp": ts_now,
            }

        with ThreadPoolExecutor(max_workers=8) as pool:
            updated = list(pool.map(fetch_one_index, base_indices))

        self._cache["indices"] = updated
        self._cache_ts["indices"] = time.time()
        return updated

    def get_stocks(self) -> List[Dict[str, Any]]:
        if self._is_fresh("stocks"):
            return self._cache["stocks"]

        base_stocks = self.fallback.get_stocks()
        ts_now = _now_ist()

        def fetch_one_stock(s: Dict[str, Any]) -> Dict[str, Any]:
            chart = _fetch_yahoo_chart(f"{s['symbol']}.NS", range_str="5d", interval="1d")
            if chart and "meta" in chart:
                meta = chart["meta"]
                price = float(meta.get("regularMarketPrice") or s["last_price"])
                prev = float(meta.get("chartPreviousClose") or meta.get("previousClose") or s["prev_close"])
                vol = int(meta.get("regularMarketVolume") or s["volume"])
                chg_pct = round(((price - prev) / prev) * 100.0, 2) if prev else s["day_change_pct"]
                return {
                    **s,
                    "last_price": round(price, 2),
                    "prev_close": round(prev, 2),
                    "day_change_pct": chg_pct,
                    "volume": vol,
                    "source_attribution": "LIVE NSE FEED (Yahoo Finance .NS)",
                    "as_of_timestamp": ts_now,
                }
            return {
                **s,
                "source_attribution": "HYBRID FALLBACK (NSE/BSE Reference)",
                "as_of_timestamp": ts_now,
            }

        with ThreadPoolExecutor(max_workers=10) as pool:
            updated = list(pool.map(fetch_one_stock, base_stocks))

        self._cache["stocks"] = updated
        self._cache_ts["stocks"] = time.time()
        return updated

    def get_ohlcv(self, symbol: str, timeframe: str = "1D") -> List[Dict[str, Any]]:
        sym = symbol.upper()
        cache_key = f"ohlcv:{sym}:{timeframe}"
        if self._is_fresh(cache_key):
            return self._cache[cache_key]

        tf_map = {
            "5m": ("5d", "5m"),
            "15m": ("5d", "15m"),
            "30m": ("1mo", "30m"),
            "1h": ("3mo", "60m"),
            "1D": ("1y", "1d"),
            "1W": ("2y", "1wk"),
            "1M": ("5y", "1mo"),
        }
        rng, iv = tf_map.get(timeframe, ("1y", "1d"))
        chart = _fetch_yahoo_chart(f"{sym}.NS", range_str=rng, interval=iv)
        if chart and "timestamp" in chart and "indicators" in chart:
            timestamps = chart.get("timestamp") or []
            quotes = (chart.get("indicators", {}).get("quote") or [{}])[0]
            opens = quotes.get("open") or []
            highs = quotes.get("high") or []
            lows = quotes.get("low") or []
            closes = quotes.get("close") or []
            vols = quotes.get("volume") or []

            candles = []
            for i, ts in enumerate(timestamps):
                if i < len(closes) and closes[i] is not None and opens[i] is not None:
                    dt_str = datetime.fromtimestamp(ts, tz=IST).strftime("%Y-%m-%d" if iv in ("1d", "1wk", "1mo") else "%Y-%m-%d %H:%M")
                    candles.append({
                        "ts": dt_str,
                        "open": round(float(opens[i]), 2),
                        "high": round(float(highs[i] or closes[i]), 2),
                        "low": round(float(lows[i] or closes[i]), 2),
                        "close": round(float(closes[i]), 2),
                        "volume": int(vols[i] or 0),
                    })
            if len(candles) >= 15:
                self._cache[cache_key] = candles
                self._cache_ts[cache_key] = time.time()
                return candles

        return self.fallback.get_ohlcv(sym, timeframe)
