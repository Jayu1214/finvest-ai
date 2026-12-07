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
from app.services.news_sentiment import get_live_news_items
from app.services.live_mf import get_live_mutual_funds
from app.services.live_ipo_macro import get_live_ipos, get_live_macro_data, get_live_market_extras
from app.services.ai_assistant import generate_grounded_assistant_reply
from app.services.sebi_compliance import get_compliance_disclosures
from app.pipelines.etl_scheduler import run_market_ingestion_pipeline

router = APIRouter(prefix="/api")


def build_fast_universe_scores(horizon: str = "medium_term", custom_weights: Optional[Dict[str, float]] = None):
    provider = get_active_provider()
    stocks = provider.get_stocks()
    stocks_map = {s["symbol"]: s for s in stocks}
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
        ohlcv = provider.fallback.get_ohlcv(sym, "1D") if hasattr(provider, "fallback") else provider.get_ohlcv(sym, "1D")
        tech = compute_technical_suite(ohlcv)
        fund = evaluate_fundamentals(s, stocks)
        rec = compute_multi_factor_score(s, tech, fund, sent_map[sym], horizon=horizon, custom_weights=custom_weights)
        tech_map[sym] = tech
        fund_map[sym] = fund
        recommendations.append(rec)

    recommendations.sort(key=lambda x: x["overall_score"], reverse=True)
    return provider, stocks, stocks_map, tech_map, fund_map, recommendations


@router.get("/health")
def health_check():
    provider = get_active_provider()
    total_universe = len(provider.load_full_nse_master()) if hasattr(provider, "load_full_nse_master") else len(provider.get_stocks())
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": "4.0.0",
        "data_mode": settings.DATA_MODE,
        "active_provider": provider.provider_name,
        "total_nse_universe": total_universe,
        "compliance": get_compliance_disclosures(),
    }


@router.post("/pipelines/ingest")
def trigger_ingestion():
    return run_market_ingestion_pipeline()


@router.get("/overview")
def get_overview():
    provider, stocks, stocks_map, tech_map, _, recs = build_fast_universe_scores()
    total_nse_count = len(provider.load_full_nse_master()) if hasattr(provider, "load_full_nse_master") else len(stocks)
    indices = provider.get_indices()
    news_items = get_live_news_items()
    extras = get_live_market_extras()
    sorted_by_chg = sorted(stocks, key=lambda x: x["day_change_pct"], reverse=True)
    sorted_by_vol = sorted(stocks, key=lambda x: x["volume"], reverse=True)

    sector_perf: Dict[str, List[float]] = {}
    sector_mcap: Dict[str, float] = {}
    for s in stocks:
        sector_perf.setdefault(s["sector"], []).append(s["day_change_pct"])
        sector_mcap[s["sector"]] = sector_mcap.get(s["sector"], 0.0) + s["market_cap_cr"]

    sectors = [
        {
            "sector": sec,
            "avg_change_pct": round(sum(vals) / len(vals), 2),
            "stock_count": len(vals),
            "total_mcap_cr": round(sector_mcap.get(sec, 0.0), 0),
        }
        for sec, vals in sector_perf.items()
    ]
    sectors.sort(key=lambda x: x["total_mcap_cr"], reverse=True)

    advances = sum(1 for s in stocks if s["day_change_pct"] > 0)
    declines = sum(1 for s in stocks if s["day_change_pct"] < 0)
    ts_live = stocks[0]["as_of_timestamp"] if stocks else SNAPSHOT_TIMESTAMP
    src_live = stocks[0]["source_attribution"] if stocks else SOURCE_LABEL

    return {
        "total_nse_universe": total_nse_count,
        "indices": indices,
        "market_breadth": {
            "advances": advances,
            "declines": declines,
            "unchanged": len(stocks) - advances - declines,
            "ad_ratio": round(advances / max(declines, 1), 2),
            "pct_above_50ema": round(sum(1 for sym in tech_map if stocks_map[sym]["last_price"] > tech_map[sym]["indicators"]["ema_50"]) / max(len(stocks), 1) * 100.0, 1),
            "regime": f"Live Breadth Across {total_nse_count} NSE Listed Equities",
        },
        "sectors": sectors,
        "top_gainers": sorted_by_chg[:8],
        "top_losers": list(reversed(sorted_by_chg[-8:])),
        "most_active": sorted_by_vol[:8],
        "top_ai_recommendations": recs[:8],
        "latest_news": news_items[:6],
        "corporate_actions": extras.get("corporate_actions", []),
        "fii_dii": extras.get("fii_dii", []),
        "source_attribution": src_live,
        "as_of_timestamp": ts_live,
    }


@router.get("/stocks")
def list_stocks(
    search: str = "",
    sector: str = "ALL",
    page: int = 1,
    limit: int = 50,
    sort_by: str = "overall_score",
    order: str = "desc",
):
    provider = get_active_provider()
    if hasattr(provider, "query_all_stocks"):
        page_stocks, total_count, sectors = provider.query_all_stocks(search=search, sector=sector, page=page, limit=limit)
    else:
        page_stocks = provider.get_stocks()
        total_count = len(page_stocks)
        sectors = sorted(list({s["sector"] for s in page_stocks}))

    news_items = get_live_news_items()
    enriched = []
    for s in page_stocks:
        sym = s["symbol"]
        ohlcv = provider.fallback.get_ohlcv(sym, "1D") if hasattr(provider, "fallback") else provider.get_ohlcv(sym, "1D")
        tech = compute_technical_suite(ohlcv)
        fund = evaluate_fundamentals(s, page_stocks)
        rel = [n["sentiment_score"] for n in news_items if sym in n["related_symbols"]]
        sent = round(sum(rel) / len(rel), 1) if rel else 64.0
        rec = compute_multi_factor_score(s, tech, fund, sent)
        enriched.append({
            **s,
            "technical_score": tech["technical_score"],
            "trend_state": tech["trend_state"],
            "rsi_14": tech["indicators"]["rsi_14"],
            "adx_14": tech["indicators"]["adx_14"],
            "golden_cross": tech["golden_cross"],
            "fundamental_score": fund["fundamental_score"],
            "valuation_score": fund["valuation_score"],
            "growth_score": fund["growth_score"],
            "overall_score": rec["overall_score"],
            "classification": rec["classification"],
        })

    reverse = order.lower() != "asc"
    if sort_by in ("pe", "roe", "pb"):
        enriched.sort(key=lambda x: float(x.get("fundamentals", {}).get(sort_by) or 0.0), reverse=reverse)
    elif sort_by in ("overall_score", "last_price", "day_change_pct", "market_cap_cr", "rsi_14", "volume"):
        enriched.sort(key=lambda x: float(x.get(sort_by) or 0.0), reverse=reverse)

    ts_live = enriched[0]["as_of_timestamp"] if enriched else SNAPSHOT_TIMESTAMP
    src_live = enriched[0]["source_attribution"] if enriched else SOURCE_LABEL
    return {
        "stocks": enriched,
        "total": total_count,
        "page": page,
        "limit": limit,
        "sectors": sectors,
        "source_attribution": src_live,
        "as_of_timestamp": ts_live,
    }


@router.get("/stocks/{symbol}")
def get_stock_detail(symbol: str, timeframe: str = "1D"):
    sym = symbol.upper().strip()
    provider = get_active_provider()
    stocks = provider.get_stocks()
    stock = provider.resolve_symbol(sym)
    if not stock:
        raise HTTPException(status_code=404, detail=f"Symbol {sym} not found on NSE.")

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
    _, stocks, _, _, _, recs = build_fast_universe_scores(horizon=req.horizon, custom_weights=req.weights)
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
    sym = symbol.upper().strip()
    provider = get_active_provider()
    provider.resolve_symbol(sym)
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
    sym = req.symbol.upper().strip()
    provider.resolve_symbol(sym)
    ohlcv = provider.get_ohlcv(sym, "1D")
    if not ohlcv:
        raise HTTPException(status_code=404, detail="Symbol not found")
    return run_strategy_backtest(
        symbol=sym,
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
    provider, stocks, stocks_map, _, _, _ = build_fast_universe_scores()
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
    ohlcv_map = {
        h["symbol"]: (provider.fallback.get_ohlcv(h["symbol"], "1D") if hasattr(provider, "fallback") else provider.get_ohlcv(h["symbol"], "1D"))
        for h in holdings
    }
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
    return get_live_ipos()


@router.get("/mutual-funds")
def get_mutual_funds(search: str = "", category: str = "ALL", sort_by: str = "cagr_3y", order: str = "desc"):
    funds, total_catalog = get_live_mutual_funds(search=search, category=category, sort_by=sort_by, order=order)
    return {
        "funds": funds,
        "total_amfi_schemes": total_catalog,
        "source_attribution": "LIVE AMFI NAV API (api.mfapi.in)",
        "as_of_timestamp": funds[0].get("nav_date", SNAPSHOT_TIMESTAMP) if funds else SNAPSHOT_TIMESTAMP,
    }


@router.get("/macro")
def get_macro():
    return get_live_macro_data()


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
    _, stocks, _, _, _, recs = build_fast_universe_scores()
    port = get_portfolio()
    funds, _ = get_live_mutual_funds()
    bundle = {
        "stocks": stocks,
        "recommendations": recs,
        "news": get_live_news_items(),
        "ipos": get_live_ipos().get("ipos", []),
        "mutual_funds": funds,
        "macro": get_live_macro_data(),
        "portfolio": port,
    }
    return generate_grounded_assistant_reply(req.query, bundle, api_key_override=req.gemini_api_key)
