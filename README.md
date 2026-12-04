# FINVEST AI Enterprise v2.0 — Complete End-to-End Indian Financial Intelligence Platform

FINVEST AI Enterprise v2.0 is a full-stack, institutional-grade AI financial intelligence terminal built for the Indian stock market (**NSE & BSE**), featuring **30 flagship Indian equities across 12 sectors**, **20 dedicated Next.js 14 App Router pages**, a **modular FastAPI v1 REST + WebSocket backend**, **walk-forward validated ML ensemble forecasting**, **cost-adjusted strategy backtesting**, **VaR & correlation portfolio risk diagnostics**, **Mainboard/SME IPO & Step-Up SIP intelligence**, and a **RAG-grounded AI Financial Assistant**.

## Quick Start Options

### 1. Instant Zero-Setup Browser Preview (3 Seconds)
Open `instant-preview/index.html` directly in Chrome, Edge, or Safari. No Node.js, Python, or Docker installation is required.

### 2. Full-Stack Local Development (Backend + Frontend)
```bash
# Terminal 1 — FastAPI Backend (:8000)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Next.js 14 Frontend (:3000)
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

### 3. Full Containerized Production Stack (Docker Compose + Nginx)
```bash
docker compose up --build
```
Launches Nginx Gateway (`:8080`), Next.js (`:3000`), FastAPI (`:8000`), TimescaleDB/PostgreSQL (`:5432`), and Redis (`:6379`).
