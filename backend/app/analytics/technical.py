from typing import Any, Dict, List
import numpy as np
import pandas as pd


def compute_technical_suite(ohlcv: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not ohlcv or len(ohlcv) < 10:
        return {"error": "Insufficient OHLCV history"}

    df = pd.DataFrame(ohlcv)
    close = df["close"].astype(float)
    high = df["high"].astype(float)
    low = df["low"].astype(float)
    vol = df["volume"].astype(float)

    df["sma_50"] = close.rolling(50, min_periods=1).mean()
    df["sma_200"] = close.rolling(200, min_periods=1).mean()
    df["ema_20"] = close.ewm(span=20, adjust=False).mean()
    df["ema_50"] = close.ewm(span=50, adjust=False).mean()
    df["ema_100"] = close.ewm(span=100, adjust=False).mean()
    df["ema_200"] = close.ewm(span=200, adjust=False).mean()

    delta = close.diff()
    gain = delta.clip(lower=0).ewm(alpha=1/14, min_periods=14, adjust=False).mean()
    loss = (-delta.clip(upper=0)).ewm(alpha=1/14, min_periods=14, adjust=False).mean()
    rs = gain / loss.replace(0, np.nan)
    df["rsi_14"] = (100 - (100 / (1 + rs))).fillna(50.0)

    ema12 = close.ewm(span=12, adjust=False).mean()
    ema26 = close.ewm(span=26, adjust=False).mean()
    df["macd"] = ema12 - ema26
    df["macd_signal"] = df["macd"].ewm(span=9, adjust=False).mean()
    df["macd_hist"] = df["macd"] - df["macd_signal"]

    bb_mid = close.rolling(20, min_periods=1).mean()
    bb_std = close.rolling(20, min_periods=1).std().fillna(0)
    df["bb_upper"] = bb_mid + 2 * bb_std
    df["bb_middle"] = bb_mid
    df["bb_lower"] = bb_mid - 2 * bb_std

    typical_price = (high + low + close) / 3.0
    df["vwap"] = (typical_price * vol).rolling(20, min_periods=1).sum() / vol.rolling(20, min_periods=1).sum().replace(0, 1)

    prev_close = close.shift(1).fillna(close)
    tr = pd.concat([high - low, (high - prev_close).abs(), (low - prev_close).abs()], axis=1).max(axis=1)
    df["atr_14"] = tr.ewm(alpha=1/14, min_periods=1, adjust=False).mean()

    up_move = high.diff()
    down_move = -low.diff()
    plus_dm = np.where((up_move > down_move) & (up_move > 0), up_move, 0.0)
    minus_dm = np.where((down_move > up_move) & (down_move > 0), down_move, 0.0)
    atr_safe = df["atr_14"].replace(0, np.nan)
    plus_di = 100 * pd.Series(plus_dm).ewm(alpha=1/14, adjust=False).mean() / atr_safe
    minus_di = 100 * pd.Series(minus_dm).ewm(alpha=1/14, adjust=False).mean() / atr_safe
    dx = (100 * (plus_di - minus_di).abs() / (plus_di + minus_di).replace(0, np.nan)).fillna(20.0)
    df["adx_14"] = dx.ewm(alpha=1/14, adjust=False).mean().fillna(22.0)

    low14 = low.rolling(14, min_periods=1).min()
    high14 = high.rolling(14, min_periods=1).max()
    df["stoch_k"] = (100 * (close - low14) / (high14 - low14).replace(0, np.nan)).fillna(50.0)
    df["stoch_d"] = df["stoch_k"].rolling(3, min_periods=1).mean()

    df["tenkan_sen"] = (high.rolling(9, min_periods=1).max() + low.rolling(9, min_periods=1).min()) / 2.0
    df["kijun_sen"] = (high.rolling(26, min_periods=1).max() + low.rolling(26, min_periods=1).min()) / 2.0
    df["senkou_a"] = (df["tenkan_sen"] + df["kijun_sen"]) / 2.0
    df["senkou_b"] = (high.rolling(52, min_periods=1).max() + low.rolling(52, min_periods=1).min()) / 2.0

    direction = np.sign(close.diff()).fillna(0)
    df["obv"] = (direction * vol).cumsum()

    hl2 = (high + low) / 2.0
    df["supertrend_upper"] = hl2 + 3.0 * df["atr_14"]
    df["supertrend_lower"] = hl2 - 3.0 * df["atr_14"]
    df["supertrend_dir"] = np.where(close > df["supertrend_lower"].shift(1).fillna(hl2), "Bullish", "Bearish")
    df["psar"] = np.where(close >= df["ema_20"], low.rolling(5, min_periods=1).min(), high.rolling(5, min_periods=1).max())

    recent_60 = df.tail(60)
    swing_high = float(recent_60["high"].max())
    swing_low = float(recent_60["low"].min())
    diff = swing_high - swing_low
    fibonacci = {
        "swing_high": round(swing_high, 2),
        "swing_low": round(swing_low, 2),
        "retracement_23_6": round(swing_high - 0.236 * diff, 2),
        "retracement_38_2": round(swing_high - 0.382 * diff, 2),
        "retracement_50_0": round(swing_high - 0.500 * diff, 2),
        "retracement_61_8": round(swing_high - 0.618 * diff, 2),
        "extension_127_2": round(swing_high + 0.272 * diff, 2),
        "extension_161_8": round(swing_high + 0.618 * diff, 2),
    }

    last_close = float(close.iloc[-1])
    support_levels = sorted(list({
        round(float(recent_60["low"].quantile(0.10)), 2),
        round(float(recent_60["low"].quantile(0.25)), 2),
        round(float(df["ema_50"].iloc[-1]), 2),
    }))
    resistance_levels = sorted(list({
        round(float(recent_60["high"].quantile(0.85)), 2),
        round(float(recent_60["high"].max()), 2),
        round(swing_high + 0.272 * diff, 2),
    }))

    patterns = _detect_candlestick_patterns(df.tail(5))

    ema20_val = float(df["ema_20"].iloc[-1])
    ema50_val = float(df["ema_50"].iloc[-1])
    sma200_val = float(df["sma_200"].iloc[-1])
    rsi_val = float(df["rsi_14"].iloc[-1])
    macd_hist_val = float(df["macd_hist"].iloc[-1])
    adx_val = float(df["adx_14"].iloc[-1])

    if last_close > ema20_val > ema50_val and macd_hist_val > 0:
        trend_state = "Bullish Momentum Strengthening" if adx_val >= 23 else "Bullish Trend"
    elif last_close < ema20_val < ema50_val and macd_hist_val < 0:
        trend_state = "Bearish Breakdown" if adx_val >= 23 else "Bearish Trend"
    elif last_close > ema50_val and rsi_val < 48:
        trend_state = "Pullback in Uptrend"
    else:
        trend_state = "Sideways Consolidation"

    tech_score = 50.0
    tech_score += 12.0 if last_close > ema20_val else -10.0
    tech_score += 12.0 if last_close > ema50_val else -10.0
    tech_score += 8.0 if last_close > sma200_val else -8.0
    tech_score += 10.0 if macd_hist_val > 0 else -8.0
    if 50 <= rsi_val <= 68:
        tech_score += 10.0
    elif rsi_val > 72:
        tech_score -= 4.0
    elif rsi_val < 32:
        tech_score += 4.0
    tech_score = round(float(np.clip(tech_score, 15.0, 96.0)), 1)

    latest = df.iloc[-1]
    series_records = [
        {
            "ts": row["ts"],
            "open": round(float(row["open"]), 2),
            "high": round(float(row["high"]), 2),
            "low": round(float(row["low"]), 2),
            "close": round(float(row["close"]), 2),
            "volume": int(row["volume"]),
            "ema_20": round(float(row["ema_20"]), 2),
            "ema_50": round(float(row["ema_50"]), 2),
            "sma_200": round(float(row["sma_200"]), 2),
            "bb_upper": round(float(row["bb_upper"]), 2),
            "bb_lower": round(float(row["bb_lower"]), 2),
            "vwap": round(float(row["vwap"]), 2),
            "rsi_14": round(float(row["rsi_14"]), 2),
            "macd": round(float(row["macd"]), 2),
            "macd_signal": round(float(row["macd_signal"]), 2),
            "macd_hist": round(float(row["macd_hist"]), 2),
            "senkou_a": round(float(row["senkou_a"]), 2),
            "senkou_b": round(float(row["senkou_b"]), 2),
        }
        for _, row in df.tail(90).iterrows()
    ]

    return {
        "technical_score": tech_score,
        "trend_state": trend_state,
        "golden_cross": bool(df["sma_50"].iloc[-1] > df["sma_200"].iloc[-1]),
        "indicators": {
            "rsi_14": round(float(latest["rsi_14"]), 2),
            "macd": round(float(latest["macd"]), 2),
            "macd_signal": round(float(latest["macd_signal"]), 2),
            "macd_hist": round(float(latest["macd_hist"]), 2),
            "ema_20": round(float(latest["ema_20"]), 2),
            "ema_50": round(float(latest["ema_50"]), 2),
            "ema_100": round(float(latest["ema_100"]), 2),
            "ema_200": round(float(latest["ema_200"]), 2),
            "sma_50": round(float(latest["sma_50"]), 2),
            "sma_200": round(float(latest["sma_200"]), 2),
            "bb_upper": round(float(latest["bb_upper"]), 2),
            "bb_middle": round(float(latest["bb_middle"]), 2),
            "bb_lower": round(float(latest["bb_lower"]), 2),
            "vwap": round(float(latest["vwap"]), 2),
            "atr_14": round(float(latest["atr_14"]), 2),
            "adx_14": round(float(latest["adx_14"]), 2),
            "stoch_k": round(float(latest["stoch_k"]), 2),
            "stoch_d": round(float(latest["stoch_d"]), 2),
            "tenkan_sen": round(float(latest["tenkan_sen"]), 2),
            "kijun_sen": round(float(latest["kijun_sen"]), 2),
            "supertrend_dir": str(latest["supertrend_dir"]),
            "psar": round(float(latest["psar"]), 2),
            "obv": int(latest["obv"]),
        },
        "fibonacci": fibonacci,
        "support_levels": support_levels,
        "resistance_levels": resistance_levels,
        "candlestick_patterns": patterns,
        "series": series_records,
    }


def _detect_candlestick_patterns(recent: pd.DataFrame) -> List[Dict[str, str]]:
    patterns = []
    if len(recent) < 3:
        return patterns
    c1 = recent.iloc[-1]
    c0 = recent.iloc[-2]
    body1 = abs(c1["close"] - c1["open"])
    rng1 = max(c1["high"] - c1["low"], 0.01)
    upper_wick1 = c1["high"] - max(c1["open"], c1["close"])
    lower_wick1 = min(c1["open"], c1["close"]) - c1["low"]

    if body1 / rng1 < 0.14:
        patterns.append({
            "name": "Doji",
            "bias": "Neutral / Indecision",
            "date": str(c1["ts"]),
            "explanation": "Open and close converged tightly, signaling equilibrium between buyers and sellers; watch next session breakout for confirmation."
        })
    elif lower_wick1 > 2.0 * body1 and upper_wick1 < 0.4 * body1:
        patterns.append({
            "name": "Hammer",
            "bias": "Bullish Reversal",
            "date": str(c1["ts"]),
            "explanation": "Intraday sellers pushed price lower before buyers reclaimed near the high, indicating demand absorption at support."
        })
    elif upper_wick1 > 2.0 * body1 and lower_wick1 < 0.4 * body1:
        patterns.append({
            "name": "Shooting Star / Inverted Hammer",
            "bias": "Bearish Rejection",
            "date": str(c1["ts"]),
            "explanation": "Intraday rally met overhead supply near session highs; warrants caution unless confirmed by higher volume follow-through."
        })

    if c1["close"] > c1["open"] and c0["close"] < c0["open"] and c1["close"] >= c0["open"] and c1["open"] <= c0["close"]:
        patterns.append({
            "name": "Bullish Engulfing",
            "bias": "Bullish Momentum",
            "date": str(c1["ts"]),
            "explanation": "Current green candle completely engulfed the prior red body, reflecting strong institutional buying interest."
        })
    elif c1["close"] < c1["open"] and c0["close"] > c0["open"] and c1["open"] >= c0["close"] and c1["close"] <= c0["open"]:
        patterns.append({
            "name": "Bearish Engulfing",
            "bias": "Bearish Momentum",
            "date": str(c1["ts"]),
            "explanation": "Current red candle engulfed the prior session's gains, signaling distribution and near-term supply pressure."
        })

    if not patterns:
        patterns.append({
            "name": "Standard Continuation Bar",
            "bias": "Trend Aligned",
            "date": str(c1["ts"]),
            "explanation": "No extreme reversal candle detected; price action remains aligned with prevailing moving-average structure."
        })
    return patterns
