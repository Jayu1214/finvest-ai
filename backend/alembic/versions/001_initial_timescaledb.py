"""Initial TimescaleDB & PostgreSQL migration for FINVEST AI Enterprise

Revision ID: 001_initial
Create Date: 2026-12-04
"""

def upgrade(connection):
    with open("app/db/schema.sql", "r", encoding="utf-8") as f:
        connection.execute(f.read())


def downgrade(connection):
    for tbl in [
        "audit_logs", "alerts", "watchlist_items", "portfolio_transactions",
        "portfolios", "historical_predictions", "fundamentals", "ohlcv_timeseries",
        "securities", "users"
    ]:
        connection.execute(f"DROP TABLE IF EXISTS {tbl} CASCADE;")
