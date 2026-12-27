from typing import Any, Dict, Optional

DEFAULT_WEIGHTS = {
    "fundamental": 0.25,
    "technical": 0.20,
    "valuation": 0.15,
    "momentum": 0.15,
    "growth": 0.10,
    "sentiment": 0.10,
    "market_sector": 0.05,
}

HORIZON_WEIGHTS = {
    "short_term": {"fundamental": 0.10, "technical": 0.32, "valuation": 0.08, "momentum": 0.28, "growth": 0.05, "sentiment": 0.12, "market_sector": 0.05},
    "medium_term": {"fundamental": 0.22, "technical": 0.22, "valuation": 0.15, "momentum": 0.16, "growth": 0.10, "sentiment": 0.10, "market_sector": 0.05},
    "long_term": {"fundamental": 0.34, "technical": 0.10, "valuation": 0.20, "momentum": 0.08, "growth": 0.18, "sentiment": 0.05, "market_sector": 0.05},
    "value": {"fundamental": 0.28, "technical": 0.10, "valuation": 0.34, "momentum": 0.08, "growth": 0.10, "sentiment": 0.05, "market_sector": 0.05},
    "growth": {"fundamental": 0.24, "technical": 0.15, "valuation": 0.10, "momentum": 0.18, "growth": 0.23, "sentiment": 0.05, "market_sector": 0.05},
}


def compute_multi_factor_score(
    stock: Dict[str, Any],
    tech_suite: Dict[str, Any],
    fund_eval: Dict[str, Any],
    sentiment_score: float = 64.0,
    horizon: str = "medium_term",
    custom_weights: Optional[Dict[str, float]] = None,
) -> Dict[str, Any]:
    weights = custom_weights or HORIZON_WEIGHTS.get(horizon, DEFAULT_WEIGHTS)
    total_w = sum(weights.values()) or 1.0
    norm_w = {k: v / total_w for k, v in weights.items()}

    ind = tech_suite.get("indicators") or {}
    rsi = float(ind.get("rsi_14", 50.0))
    macd_hist = float(ind.get("macd_hist", 0.0))
    momentum_score = 52.0 + stock["day_change_pct"] * 4.5 + (6.0 if macd_hist > 0 else -5.0)
    if 52 <= rsi <= 70:
        momentum_score += 8.0
    if (stock.get("delivery_pct") or 50) > 58:
        momentum_score += 5.0
    momentum_score = round(min(max(momentum_score, 15.0), 96.0), 1)

    sector_boost = {
        "Financial Services": 74.0,
        "Information Technology": 72.0,
        "Capital Goods & Infra": 70.0,
        "Telecom": 69.0,
        "Healthcare & Pharma": 68.0,
        "Automobiles": 65.0,
        "Power & Utilities": 67.0,
        "Energy & Conglomerate": 64.0,
        "FMCG": 61.0,
        "Metals & Mining": 63.0,
        "Consumer Discretionary": 66.0,
        "Materials & Cement": 56.0,
    }.get(stock["sector"], 62.0)

    factors = {
        "fundamental": fund_eval["fundamental_score"],
        "technical": float(tech_suite.get("technical_score", 50.0)),
        "valuation": fund_eval["valuation_score"],
        "momentum": momentum_score,
        "growth": fund_eval["growth_score"],
        "sentiment": round(sentiment_score, 1),
        "market_sector": sector_boost,
    }

    overall = round(sum(factors[k] * norm_w.get(k, 0.0) for k in factors), 1)

    if overall >= 76:
        label = "Strong positive setup"
    elif overall >= 65:
        label = "Positive setup"
    elif overall >= 52:
        label = "Neutral"
    elif overall >= 42:
        label = "Caution"
    else:
        label = "Negative setup"

    price = stock["last_price"]
    atr = float(ind.get("atr_14", max(price * 0.02, 1.0)))
    entry_low = round(price - 0.6 * atr, 2)
    entry_high = round(price + 0.25 * atr, 2)
    target_1 = round(price + 2.2 * atr, 2)
    target_2 = round(price + 3.8 * atr, 2)
    stop_loss = round(price - 1.5 * atr, 2)

    conflicts = []
    if factors["fundamental"] >= 72 and factors["technical"] < 52:
        conflicts.append("Strong fundamentals diverge from weak near-term technical structure.")
    if factors["technical"] >= 72 and factors["valuation"] < 48:
        conflicts.append("Strong momentum/technicals, but valuation multiples are elevated vs sector.")
    if stock["day_change_pct"] < -2.0 and factors["fundamental"] >= 70:
        conflicts.append("Sharp single-day pullback despite healthy medium-term earnings trajectory.")

    risk_class = "Low-Moderate" if stock["beta"] < 0.85 else ("Moderate" if stock["beta"] <= 1.08 else "Elevated")

    return {
        "symbol": stock["symbol"],
        "name": stock["name"],
        "sector": stock["sector"],
        "last_price": price,
        "day_change_pct": stock["day_change_pct"],
        "horizon": horizon,
        "overall_score": overall,
        "classification": label,
        "risk_classification": risk_class,
        "factor_scores": factors,
        "weights_applied": {k: round(v * 100, 1) for k, v in norm_w.items()},
        "trade_levels": {
            "entry_zone": [entry_low, entry_high],
            "target_1": target_1,
            "target_2": target_2,
            "stop_loss_reference": stop_loss,
            "support": (tech_suite.get("support_levels") or [round(price * 0.95, 2)])[0],
            "resistance": (tech_suite.get("resistance_levels") or [round(price * 1.05, 2)])[-1],
        },
        "bullish_scenario": f"Sustained hold above ₹{ind.get('ema_20', round(price, 2))} (20-EMA) with volume expansion opens path toward ₹{target_1}–₹{target_2}.",
        "bearish_scenario": f"Failure to hold ₹{stop_loss} invalidation level amid macro or sector headwinds could retest ₹{(tech_suite.get('support_levels') or [round(price * 0.95, 2)])[0]}.",
        "conflicting_signals": conflicts,
        "missing_data_indicators": [],
        "model_version": "FINVEST-MFS-v2.0.0",
        "formula_note": "Weighted linear combination of sector-normalized factor percentiles; research ranking aid only, not a guarantee of return.",
        "source_attribution": stock["source_attribution"],
        "as_of_timestamp": stock["as_of_timestamp"],
    }
