-- FINVEST AI Enterprise Relational & Time-Series Schema (PostgreSQL 15 / TimescaleDB / SQLite)
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    role VARCHAR(32) DEFAULT 'researcher',
    risk_profile VARCHAR(32) DEFAULT 'Moderate',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS securities (
    symbol VARCHAR(32) PRIMARY KEY,
    bse_code VARCHAR(16),
    isin VARCHAR(24),
    name VARCHAR(200) NOT NULL,
    sector VARCHAR(100) NOT NULL,
    industry VARCHAR(120) NOT NULL,
    market_cap_cr REAL NOT NULL,
    cap_category VARCHAR(32) NOT NULL,
    last_price REAL NOT NULL,
    prev_close REAL NOT NULL,
    day_change_pct REAL NOT NULL,
    volume INTEGER NOT NULL,
    delivery_pct REAL,
    beta REAL DEFAULT 1.0,
    source_attribution VARCHAR(255) NOT NULL,
    as_of_timestamp VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS ohlcv_timeseries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    symbol VARCHAR(32) NOT NULL REFERENCES securities(symbol),
    timeframe VARCHAR(16) NOT NULL DEFAULT '1D',
    ts VARCHAR(32) NOT NULL,
    open REAL NOT NULL,
    high REAL NOT NULL,
    low REAL NOT NULL,
    close REAL NOT NULL,
    volume INTEGER NOT NULL,
    UNIQUE(symbol, timeframe, ts)
);

CREATE TABLE IF NOT EXISTS fundamentals (
    symbol VARCHAR(32) PRIMARY KEY REFERENCES securities(symbol),
    pe REAL,
    forward_pe REAL,
    pb REAL,
    ev_ebitda REAL,
    peg REAL,
    dividend_yield REAL,
    roe REAL,
    roce REAL,
    roa REAL,
    debt_to_equity REAL,
    interest_coverage REAL,
    current_ratio REAL,
    gross_margin REAL,
    operating_margin REAL,
    net_margin REAL,
    revenue_growth_3y REAL,
    eps_growth_3y REAL,
    fcf_cr REAL,
    promoter_holding REAL,
    fii_holding REAL,
    dii_holding REAL,
    intrinsic_value_dcf REAL,
    financial_history_json TEXT,
    source_attribution VARCHAR(255) NOT NULL,
    as_of_timestamp VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS historical_predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    symbol VARCHAR(32) NOT NULL REFERENCES securities(symbol),
    horizon VARCHAR(24) NOT NULL,
    model_version VARCHAR(64) NOT NULL,
    created_at VARCHAR(64) NOT NULL,
    base_price REAL NOT NULL,
    predicted_central REAL NOT NULL,
    lower_95 REAL NOT NULL,
    upper_95 REAL NOT NULL,
    prob_positive REAL NOT NULL,
    actual_price REAL,
    out_of_sample_mape REAL,
    directional_accuracy REAL
);

CREATE TABLE IF NOT EXISTS portfolios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER DEFAULT 1,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS portfolio_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    portfolio_id INTEGER NOT NULL REFERENCES portfolios(id),
    symbol VARCHAR(32) NOT NULL,
    tx_type VARCHAR(16) NOT NULL,
    quantity REAL NOT NULL,
    price REAL NOT NULL,
    fees REAL DEFAULT 0.0,
    tx_date VARCHAR(32) NOT NULL,
    notes TEXT
);

CREATE TABLE IF NOT EXISTS watchlist_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER DEFAULT 1,
    symbol VARCHAR(32) NOT NULL,
    target_entry REAL,
    target_exit REAL,
    stop_loss REAL,
    notes TEXT,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER DEFAULT 1,
    symbol VARCHAR(32) NOT NULL,
    alert_type VARCHAR(48) NOT NULL,
    condition_text VARCHAR(255) NOT NULL,
    threshold_value REAL,
    channel VARCHAR(32) DEFAULT 'in-app',
    frequency VARCHAR(32) DEFAULT 'once_per_day',
    is_active INTEGER DEFAULT 1,
    triggered_count INTEGER DEFAULT 0,
    last_triggered_at VARCHAR(64)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type VARCHAR(64) NOT NULL,
    actor VARCHAR(128) DEFAULT 'system',
    details TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
