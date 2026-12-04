# FINVEST AI Enterprise v2.0 — REST & WebSocket API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service status, active data mode (`dev_sample` / `live`), timestamp, and SEBI compliance metadata |
| `POST` | `/api/pipelines/ingest` | Triggers scheduled NSE/BSE market data ingestion & validation pipeline |
| `GET` | `/api/overview` | Indices, market breadth, 12-sector heatmap, gainers/losers, top AI setups, IPOs, MFs, news |
| `GET` | `/api/stocks` | Full 30-stock NSE/BSE directory with technical, fundamental & multi-factor scores |
| `GET` | `/api/stocks/{symbol}` | Company dossier: OHLCV (`1D`/`1W`/`1M`), indicators, candlestick patterns, DCF, 30D forecast, news |
| `POST` | `/api/recommendations` | Horizon-specific (`short_term`, `medium_term`, `long_term`, `value`, `growth`) & custom-weight rankings |
| `GET` | `/api/predictions/{symbol}` | Multi-horizon (`next_session` to `12m`) ensemble forecast cones & walk-forward OOS metrics |
| `POST` | `/api/backtest` | Cost- & slippage-adjusted strategy simulation against Buy-and-Hold |
| `GET` | `/api/portfolio` | Holdings valuation, realized/unrealized P&L, VaR (95%/99%), correlation matrix, stress tests |
| `POST` | `/api/assistant` | RAG-grounded conversational research endpoint (Gemini 2.5 Flash or deterministic local RAG) |
| `WS` | `/ws/market-pulse` | Real-time WebSocket market heartbeat & alert stream |
