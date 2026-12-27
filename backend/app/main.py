import asyncio
import json
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from app.core.config import settings
from app.core.security import rate_limiter
from app.db.database import init_db, get_connection
from app.analytics.portfolio_risk import DEFAULT_SAMPLE_HOLDINGS
from app.providers.adapters import SNAPSHOT_TIMESTAMP
from app.api.v1.router import router as v1_router

app = FastAPI(
    title="FINVEST AI Enterprise — Indian Financial Intelligence Terminal API",
    version="3.0.0",
)

app.add_middleware(GZipMiddleware, minimum_size=1024)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def apply_rate_limit(request: Request, call_next):
    rate_limiter.check(request)
    return await call_next(request)


app.include_router(v1_router)


@app.on_event("startup")
def startup_event():
    init_db()
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT COUNT(*) FROM portfolios")
    if cur.fetchone()[0] == 0:
        cur.execute(
            "INSERT INTO portfolios (id, user_id, name, description) VALUES (1, 1, 'Core Indian Equity Growth', 'Primary NSE large-cap compounders & banking core')"
        )
        for h in DEFAULT_SAMPLE_HOLDINGS:
            cur.execute(
                "INSERT INTO portfolio_transactions (portfolio_id, symbol, tx_type, quantity, price, fees, tx_date, notes) VALUES (1, ?, 'BUY', ?, ?, 25.0, ?, 'Initial seeded holding')",
                (h["symbol"], h["quantity"], h["avg_buy_price"], h["buy_date"]),
            )
        for sym, entry, target, sl, note in [
            ("RELIANCE", 1445.0, 1580.0, 1395.0, "Accumulate near 20-EMA ahead of New Energy milestones"),
            ("ICICIBANK", 1310.0, 1450.0, 1265.0, "Strong ROE & credit growth leader"),
            ("HCLTECH", 1380.0, 1525.0, 1320.0, "Momentum breakout on BFSI deal ramp-up"),
            ("LT", 3690.0, 4020.0, 3540.0, "Infra capex & order book visibility"),
            ("BHARTIARTL", 1650.0, 1840.0, 1590.0, "ARPU expansion & FCF deleveraging"),
        ]:
            cur.execute(
                "INSERT INTO watchlist_items (user_id, symbol, target_entry, target_exit, stop_loss, notes) VALUES (1, ?, ?, ?, ?, ?)",
                (sym, entry, target, sl, note),
            )
        for sym, atype, cond, thresh in [
            ("HDFCBANK", "Price Target", "Crosses above ₹1,800 resistance", 1800.0),
            ("BAJFINANCE", "RSI Oversold", "RSI(14) drops below 35 after post-MPC dip", 35.0),
            ("RELIANCE", "Volume Breakout", "Daily volume exceeds 1.5x 20-day average", 1.5),
            ("NIFTY 50", "Index Level", "Support test near 25,500 zone", 25500.0),
        ]:
            cur.execute(
                "INSERT INTO alerts (user_id, symbol, alert_type, condition_text, threshold_value) VALUES (1, ?, ?, ?, ?)",
                (sym, atype, cond, thresh),
            )
    conn.commit()
    conn.close()


@app.websocket("/ws/market-pulse")
async def websocket_market_pulse(websocket: WebSocket):
    await websocket.accept()
    try:
        tick = 0
        while True:
            tick += 1
            payload = {
                "type": "HEARTBEAT_SNAPSHOT",
                "tick": tick,
                "mode": settings.DATA_MODE,
                "nifty_50": 25698.90,
                "sensex": 83796.94,
                "timestamp": SNAPSHOT_TIMESTAMP,
            }
            await websocket.send_text(json.dumps(payload))
            await asyncio.sleep(5)
    except WebSocketDisconnect:
        pass


@app.middleware("http")
async def add_cache_headers(request: Request, call_next):
    response = await call_next(request)
    if request.method == "GET" and request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "public, max-age=30, stale-while-revalidate=120")
    return response
