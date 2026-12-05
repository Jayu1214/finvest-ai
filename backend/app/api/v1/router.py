from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException
from app.core.config import settings
from app.db.database import get_connection
from app.models.schemas import (
    RecommendationFilterRequest,
    BacktestRequest,
    TransactionCreate,
    AlertCreate,
    AssistantQuery,
)
from app.providers.adapters import get_active_provider, SNAPSHOT_TIMESTAMP, SOURCE_LABEL
from app.analytics.technical import compute_technical_suite
from app.analytics.fundamental import evaluate_fundamentals
from app.analytics.scoring import compute_multi_factor_score, DEFAULT_WEIGHTS, HORIZON_WEIGHTS
from app.ml.forecaster import generate_ensemble_forecast
from app.analytics.backtester import run_strategy_backtest
from app.analytics.portfolio_risk import analyze_portfolio_and_risk
from app.services.news_sentiment import get_live_news_items, IPO_DATA, MUTUAL_FUNDS_DATA, MACRO_DATA
from app.services.ai_assistant import generate_grounded_assistant_reply
from app.services.sebi_compliance import get_compliance_disclosures
from app.pipelines.etl_scheduler import run_market_ingestion_pipeline

router = APIRouter(prefix="/api")


def build_analytics_bundle(horizon: str = "medium_term", custom_weights: Optional[Dict[str, float]] = None):
    provider = get_active_provider()
    stocks = provider.get_stocks()
    stocks_map = {s["symbol"]: s for s in stocks}
    ohlcv_map = {s["symbol"]: provider.get_ohlcv(s["symbol"], "1D") for s in stocks}
    news_items = get_live_news_items()

    sent_map: Dict[str, float] = {}
    for s in stocks:
        rel = [n["sentiment_score"] for n in news_items if s["symbol"] in n["related_symbols"]]
        sent_map[s["symbol"]] = round(sum(rel) / len(rel), 1) if rel else 64.0

    recommendations = []
    tech_map = {}
    fund_map = {}
    for s in stocks:
        sym = s["symbol"]
        tech = compute_technical_suite(ohlcv_map[sym])
        fund = evaluate_fundamentals(s, stocks)
        rec = compute_multi_factor_score(s, tech, fund, sent_map[sym], horizon=horizon, custom_weights=custom_weights)
        tech_map[sym] = tech
        fund_map[sym] = fund
        recommendations.append(rec)

    recommendations.sort(key=lambda x: x["overall_score"], reverse=True)
    return provider, stocks, stocks_map, ohlcv_map, tech_map, fund_map, recommendations


@router.get("/health")
def health_check():
    provider = get_active_provider()
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "data_mode": settings.DATA_MODE,
        "active_provider": provider.provider_name,
        "source_attribution": SOURCE_LABEL if settings.DATA_MODE != "live" else provider.provider_name,
        "as_of_timestamp": SNAPSHOT_TIMESTAMP,
        "compliance": get_compliance_disclosures(),
    }


@router.post("/pipelines/ingest")
def trigger_ingestion():
    return run_market_ingestion_pipeline()


@router.get("/overview")
def get_overview():
    provider, stocks, stocks_map, _, tech_map, _, recs = build_analytics_bundle()
    indices = provider.get_indices()
    news_items = get_live_news_items()
    sorted_by_chg = sorted(stocks, key=lambda x: x["day_change_pct"], reverse=True)
    sorted_by_vol = sorted(stocks, key=lambda x: x["volume"], reverse=True)

    sector_perf: Dict[str, List[float]] = {}
    for s in stocks:
        sector_perf.setdefault(s["sector"], []).append(s["day_change_pct"])
    sectors = [
        {"sector": sec, "avg_change_pct": round(sum(vals) / len(vals), 2), "stock_count": len(vals)}
        for sec, vals in sector_perf.items()
    ]
    sectors.sort(key=lambda x: x["avg_change_pct"], reverse=True)

    advances = sum(1 for s in stocks if s["day_change_pct"] > 0)
    declines = sum(1 for s in stocks if s["day_change_pct"] < 0)
    ts_live = stocks[0]["as_of_timestamp"] if stocks else SNAPSHOT_TIMESTAMP
    src_live = stocks[0]["source_attribution"] if stocks else SOURCE_LABEL

    return {
        "indices": indices,
        "market_breadth": {
            "advances": advances,
            "declines": declines,
            "unchanged": len(stocks) - advances - declines,
            "ad_ratio": round(advances / max(declines, 1), 2),
            "pct_above_50ema": round(sum(1 for sym in tech_map if stocks_map[sym]["last_price"] > tech_map[sym]["indicators"]["ema_50"]) / len(stocks) * 100.0, 1),
            "regime": "Live Breadth Tracking across 30 NSE Constituents",
        },
        "sectors": sectors,
        "top_gainers": sorted_by_chg[:6],
        "top_losers": list(reversed(sorted_by_chg[-6:])),
        "most_active": sorted_by_vol[:6],
        "top_ai_recommendations": recs[:6],
        "upcoming_ipos": IPO_DATA[:3],
        "mf_highlights": MUTUAL_FUNDS_DATA[:3],
        "latest_news": news_items[:5],
        "source_attribution": src_live,
        "as_of_timestamp": ts_live,
    }


@router.get("/stocks")
def list_stocks():
    _, stocks, _, _, tech_map, fund_map, recs = build_analytics_bundle()
    rec_map = {r["symbol"]: r for r in recs}
    enriched = []
    for s in stocks:
        sym = s["symbol"]
        enriched.append({
            **s,
            "technical_score": tech_map[sym]["technical_score"],
            "trend_state": tech_map[sym]["trend_state"],
            "rsi_14": tech_map[sym]["indicators"]["rsi_14"],
            "adx_14": tech_map[sym]["indicators"]["adx_14"],
            "golden_cross": tech_map[sym]["golden_cross"],
            "fundamental_score": fund_map[sym]["fundamental_score"],
            "valuation_score": fund_map[sym]["valuation_score"],
            "growth_score": fund_map[sym]["growth_score"],
            "overall_score": rec_map[sym]["overall_score"],
            "classification": rec_map[sym]["classification"],
        })
    ts_live = stocks[0]["as_of_timestamp"] if stocks else SNAPSHOT_TIMESTAMP
    src_live = stocks[0]["source_attribution"] if stocks else SOURCE_LABEL
    return {"stocks": enriched, "source_attribution": src_live, "as_of_timestamp": ts_live}


@router.get("/stocks/{symbol}")
def get_stock_detail(symbol: str, timeframe: str = "1D"):
    sym = symbol.upper()
    provider = get_active_provider()
    stocks = provider.get_stocks()
    stocks_map = {s["symbol"]: s for s in stocks}
    if sym not in stocks_map:
        raise HTTPException(status_code=404, detail=f"Symbol {sym} not found")

    stock = stocks_map[sym]
    ohlcv = provider.get_ohlcv(sym, timeframe)
    tech = compute_technical_suite(ohlcv)
    fund = evaluate_fundamentals(stock, stocks)
    news_items = get_live_news_items()
    rel_news = [n for n in news_items if sym in n["related_symbols"]]
    sent = round(sum(n["sentiment_score"] for n in rel_news) / len(rel_news), 1) if rel_news else 64.0
    rec = compute_multi_factor_score(stock, tech, fund, sent)
    forecast = generate_ensemble_forecast(
        sym, ohlcv, horizon="30d",
        as_of_timestamp=stock["as_of_timestamp"],
        source_attribution=stock["source_attribution"],
    )

    return {
        "stock": stock,
        "technical": tech,
        "fundamental": fund,
        "recommendation": rec,
        "forecast_30d": forecast,
        "news": rel_news,
        "source_attribution": stock["source_attribution"],
        "as_of_timestamp": stock["as_of_timestamp"],
    }


@router.post("/recommendations")
def get_recommendations(req: RecommendationFilterRequest):
    _, stocks, _, _, _, _, recs = build_analytics_bundle(horizon=req.horizon, custom_weights=req.weights)
    ts_live = stocks[0]["as_of_timestamp"] if stocks else SNAPSHOT_TIMESTAMP
    src_live = stocks[0]["source_attribution"] if stocks else SOURCE_LABEL
    return {
        "horizon": req.horizon,
        "default_weights": DEFAULT_WEIGHTS,
        "horizon_presets": HORIZON_WEIGHTS,
        "recommendations": recs,
        "compliance_note": "Research classifications only; not personalized investment advice or profit guarantees.",
        "source_attribution": src_live,
        "as_of_timestamp": ts_live,
    }


@router.get("/predictions/{symbol}")
def get_predictions(symbol: str, horizon: str = "30d"):
    sym = symbol.upper()
    provider = get_active_provider()
    ohlcv = provider.get_ohlcv(sym, "1D")
    if not ohlcv:
        raise HTTPException(status_code=404, detail="Symbol not found")
    return generate_ensemble_forecast(
        sym, ohlcv, horizon=horizon,
        as_of_timestamp=ohlcv[-1]["ts"],
        source_attribution=provider.provider_name,
    )


@router.post("/backtest")
def execute_backtest(req: BacktestRequest):
    provider = get_active_provider()
    ohlcv = provider.get_ohlcv(req.symbol.upper(), "1D")
    if not ohlcv:
        raise HTTPException(status_code=404, detail="Symbol not found")
    return run_strategy_backtest(
        symbol=req.symbol.upper(),
        ohlcv=ohlcv,
        strategy=req.strategy,
        initial_capital=req.initial_capital,
        stop_loss_pct=req.stop_loss_pct,
        take_profit_pct=req.take_profit_pct,
        brokerage_bps=req.brokerage_bps,
        slippage_bps=req.slippage_bps,
    )


@router.get("/portfolio")
def get_portfolio():
    _, stocks, stocks_map, ohlcv_map, _, _, _ = build_analytics_bundle()
    conn = get_connection()
    rows = conn.execute("SELECT symbol, tx_type, quantity, price, tx_date FROM portfolio_transactions WHERE portfolio_id = 1").fetchall()
    conn.close()

    agg: Dict[str, Dict[str, Any]] = {}
    for r in rows:
        sym = r["symbol"]
        if sym not in agg:
            agg[sym] = {"symbol": sym, "quantity": 0.0, "total_cost": 0.0, "buy_date": r["tx_date"]}
        if r["tx_type"] == "BUY":
            agg[sym]["quantity"] += r["quantity"]
            agg[sym]["total_cost"] += r["quantity"] * r["price"]
        elif r["tx_type"] == "SELL" and agg[sym]["quantity"] > 0:
            avg_c = agg[sym]["total_cost"] / agg[sym]["quantity"]
            agg[sym]["quantity"] = max(0.0, agg[sym]["quantity"] - r["quantity"])
            agg[sym]["total_cost"] = agg[sym]["quantity"] * avg_c

    holdings = [
        {"symbol": sym, "quantity": v["quantity"], "avg_buy_price": v["total_cost"] / v["quantity"], "buy_date": v["buy_date"]}
        for sym, v in agg.items()
        if v["quantity"] > 0
    ]
    analysis = analyze_portfolio_and_risk(holdings, stocks_map, ohlcv_map)
    ts_live = stocks[0]["as_of_timestamp"] if stocks else SNAPSHOT_TIMESTAMP
    src_live = stocks[0]["source_attribution"] if stocks else SOURCE_LABEL
    return {**analysis, "source_attribution": src_live, "as_of_timestamp": ts_live}


@router.post("/portfolio/transactions")
def add_portfolio_transaction(tx: TransactionCreate):
    conn = get_connection()
    conn.execute(
        "INSERT INTO portfolio_transactions (portfolio_id, symbol, tx_type, quantity, price, fees, tx_date, notes) VALUES (1, ?, ?, ?, ?, 20.0, ?, ?)",
        (tx.symbol.upper(), tx.tx_type.upper(), tx.quantity, tx.price, tx.tx_date, tx.notes),
    )
    conn.commit()
    conn.close()
    return {"status": "recorded", "symbol": tx.symbol.upper()}


@router.get("/news")
def get_news():
    articles = get_live_news_items()
    return {"articles": articles, "source_attribution": "Live RSS Feeds & Exchange Filings", "as_of_timestamp": SNAPSHOT_TIMESTAMP}


@router.get("/ipos")
def get_ipos():
    return {"ipos": IPO_DATA, "source_attribution": "NSE/BSE DRHP & Exchange Subscription Snapshot", "as_of_timestamp": SNAPSHOT_TIMESTAMP}


@router.get("/mutual-funds")
def get_mutual_funds():
    return {"funds": MUTUAL_FUNDS_DATA, "source_attribution": "AMFI & Scheme Factsheet Reference Snapshot", "as_of_timestamp": SNAPSHOT_TIMESTAMP}


@router.get("/macro")
def get_macro():
    return MACRO_DATA


@router.get("/watchlist")
def get_watchlist():
    conn = get_connection()
    items = [dict(r) for r in conn.execute("SELECT * FROM watchlist_items ORDER BY id DESC").fetchall()]
    conn.close()
    return {"items": items}


@router.get("/alerts")
def get_alerts():
    conn = get_connection()
    items = [dict(r) for r in conn.execute("SELECT * FROM alerts ORDER BY id DESC").fetchall()]
    conn.close()
    return {"alerts": items}


@router.post("/alerts")
def create_alert(a: AlertCreate):
    conn = get_connection()
    conn.execute(
        "INSERT INTO alerts (user_id, symbol, alert_type, condition_text, threshold_value, channel, frequency) VALUES (1, ?, ?, ?, ?, ?, ?)",
        (a.symbol.upper(), a.alert_type, a.condition_text, a.threshold_value, a.channel, a.frequency),
    )
    conn.commit()
    conn.close()
    return {"status": "created"}


@router.post("/assistant")
def query_assistant(req: AssistantQuery):
    _, stocks, _, _, _, _, recs = build_analytics_bundle()
    port = get_portfolio()
    bundle = {
        "stocks": stocks,
        "recommendations": recs,
        "news": get_live_news_items(),
        "ipos": IPO_DATA,
        "mutual_funds": MUTUAL_FUNDS_DATA,
        "macro": MACRO_DATA,
        "portfolio": port,
    }
    return generate_grounded_assistant_reply(req.query, bundle, api_key_override=req.gemini_api_key)
