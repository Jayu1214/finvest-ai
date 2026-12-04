from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class RecommendationFilterRequest(BaseModel):
    horizon: str = Field(default="medium_term", description="short_term | medium_term | long_term | value | growth")
    weights: Optional[Dict[str, float]] = None


class BacktestRequest(BaseModel):
    symbol: str = "RELIANCE"
    strategy: str = "SMA_CROSSOVER"
    initial_capital: float = 500000.0
    stop_loss_pct: float = 4.0
    take_profit_pct: float = 9.0
    brokerage_bps: float = 10.0
    slippage_bps: float = 8.0


class TransactionCreate(BaseModel):
    symbol: str
    tx_type: str = "BUY"
    quantity: float
    price: float
    tx_date: str = "2026-12-04"
    notes: str = ""


class AlertCreate(BaseModel):
    symbol: str
    alert_type: str
    condition_text: str
    threshold_value: float = 0.0
    channel: str = "in-app"
    frequency: str = "once_per_day"


class AssistantQuery(BaseModel):
    query: str
    gemini_api_key: str = ""
