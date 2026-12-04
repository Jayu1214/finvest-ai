# FINVEST AI Enterprise v2.0 — System Architecture & Engineering Specification

## 1. Logical Architecture
- **Presentation Tier (`frontend/`)**: Next.js 14 App Router with 20 dedicated routes, shared React `TerminalContext`, dark/light institutional themes, and bespoke SVG financial charting (`CandlestickChart`, `ForecastConeChart`, `EquityCurveChart`).
- **Gateway (`nginx/nginx.conf`)**: Reverse proxy unifying `/api/*`, `/ws/*`, and Next.js frontend routes on port `8080`.
- **Application & Quantitative Tier (`backend/`)**: FastAPI v1 REST + WebSocket APIs, PBKDF2 hashing, JWT tokens, sliding-window rate limiter, and pluggable `MarketDataProvider` adapters.
- **Storage Tier (`backend/app/db/`)**: Relational & time-series schema compatible with PostgreSQL 15 + TimescaleDB hypertables and zero-setup SQLite, managed via Alembic migrations.
