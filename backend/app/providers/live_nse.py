import json
import threading
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional, Tuple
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
        with urllib.request.urlopen(req, timeout=5.0) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        result = payload.get("chart", {}).get("result")
        if result and len(result) > 0:
            return result[0]
    except Exception:
        return None
    return None


def _parse_candles(chart: Dict[str, Any], intraday: bool = False) -> List[Dict[str, Any]]:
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
            dt_str = datetime.fromtimestamp(ts, tz=IST).strftime("%Y-%m-%d %H:%M" if intraday else "%Y-%m-%d")
            candles.append({
                "ts": dt_str,
                "open": round(float(opens[i]), 2),
                "high": round(float(highs[i] or closes[i]), 2),
                "low": round(float(lows[i] or closes[i]), 2),
                "close": round(float(closes[i]), 2),
                "volume": int(vols[i] or 0),
            })
    return candles


class LiveNSEMarketProvider(MarketDataProvider):
    """Single-pass concurrent NSE/BSE quote + 1Y OHLCV fetcher with thread-safe TTL cache."""
    provider_name = "LiveNSEMarketProvider (Yahoo Finance NSE/BSE Feed)"

    def __init__(self, fallback: DevSampleProvider, ttl_seconds: int = 300):
        self.fallback = fallback
        self.ttl_seconds = ttl_seconds
        self._cache: Dict[str, Any] = {}
        self._cache_ts: Dict[str, float] = {}
        self._lock = threading.Lock()

    def _is_fresh(self, key: str) -> bool:
        return key in self._cache and (time.time() - self._cache_ts.get(key, 0.0)) < self.ttl_seconds

    def get_indices(self) -> List[Dict[str, Any]]:
        with self._lock:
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

    def _refresh_all_stocks_and_daily_ohlcv(self) -> Tuple[List[Dict[str, Any]], Dict[str, List[Dict[str, Any]]]]:
        base_stocks = self.fallback.get_stocks()
        ts_now = _now_ist()

        def fetch_stock_and_1y(s: Dict[str, Any]) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
            sym = s["symbol"]
            chart = _fetch_yahoo_chart(f"{sym}.NS", range_str="1y", interval="1d")
            if chart and "meta" in chart:
                meta = chart["meta"]
                price = float(meta.get("regularMarketPrice") or s["last_price"])
                prev = float(meta.get("chartPreviousClose") or meta.get("previousClose") or s["prev_close"])
                vol = int(meta.get("regularMarketVolume") or s["volume"])
                chg_pct = round(((price - prev) / prev) * 100.0, 2) if prev else s["day_change_pct"]
                candles = _parse_candles(chart, intraday=False)
                if len(candles) < 15:
                    candles = self.fallback.get_ohlcv(sym, "1D")
                stock_obj = {
                    **s,
                    "last_price": round(price, 2),
                    "prev_close": round(prev, 2),
                    "day_change_pct": chg_pct,
                    "volume": vol,
                    "source_attribution": "LIVE NSE FEED (Yahoo Finance .NS)",
                    "as_of_timestamp": ts_now,
                }
                return stock_obj, candles
            return (
                {
                    **s,
                    "source_attribution": "HYBRID FALLBACK (NSE/BSE Reference)",
                    "as_of_timestamp": ts_now,
                },
                self.fallback.get_ohlcv(sym, "1D"),
            )

        with ThreadPoolExecutor(max_workers=15) as pool:
            results = list(pool.map(fetch_stock_and_1y, base_stocks))

        updated_stocks = [r[0] for r in results]
        now_t = time.time()
        self._cache["stocks"] = updated_stocks
        self._cache_ts["stocks"] = now_t
        ohlcv_map = {}
        for stock_obj, candles in results:
            sym = stock_obj["symbol"]
            ohlcv_map[sym] = candles
            self._cache[f"ohlcv:{sym}:1D"] = candles
            self._cache_ts[f"ohlcv:{sym}:1D"] = now_t
        return updated_stocks, ohlcv_map

    def get_stocks(self) -> List[Dict[str, Any]]:
        with self._lock:
            if self._is_fresh("stocks"):
                return self._cache["stocks"]
            stocks, _ = self._refresh_all_stocks_and_daily_ohlcv()
            return stocks

    def get_ohlcv(self, symbol: str, timeframe: str = "1D") -> List[Dict[str, Any]]:
        sym = symbol.upper()
        cache_key = f"ohlcv:{sym}:{timeframe}"
        with self._lock:
            if self._is_fresh(cache_key):
                return self._cache[cache_key]
            if timeframe == "1D":
                _, ohlcv_map = self._refresh_all_stocks_and_daily_ohlcv()
                return ohlcv_map.get(sym, self.fallback.get_ohlcv(sym, "1D"))

        tf_map = {
            "5m": ("5d", "5m"),
            "15m": ("5d", "15m"),
            "30m": ("1mo", "30m"),
            "1h": ("3mo", "60m"),
            "1W": ("2y", "1wk"),
            "1M": ("5y", "1mo"),
        }
        rng, iv = tf_map.get(timeframe, ("1y", "1d"))
        chart = _fetch_yahoo_chart(f"{sym}.NS", range_str=rng, interval=iv)
        if chart:
            candles = _parse_candles(chart, intraday=(iv in ("5m", "15m", "30m", "60m")))
            if len(candles) >= 15:
                with self._lock:
                    self._cache[cache_key] = candles
                    self._cache_ts[cache_key] = time.time()
                return candles

        return self.fallback.get_ohlcv(sym, timeframe)
