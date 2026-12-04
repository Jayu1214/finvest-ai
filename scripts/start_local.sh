#!/usr/bin/env bash
set -e
echo "Starting FINVEST AI Enterprise Backend (:8000) and Next.js Frontend (:3000)..."
(cd backend && uvicorn app.main:app --host 0.0.0.0 --port 8000) &
(cd frontend && npm run dev) &
wait
