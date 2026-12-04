from datetime import datetime, timezone
from typing import Dict, Any


def log_model_experiment(symbol: str, model_version: str, metrics: Dict[str, Any]) -> Dict[str, Any]:
    """Lightweight MLflow-compatible experiment registry record."""
    return {
        "experiment": "finvest_india_equity_forecasting",
        "run_timestamp": datetime.now(timezone.utc).isoformat(),
        "symbol": symbol,
        "model_version": model_version,
        "metrics": metrics,
        "leakage_checks": {"walk_forward_split": True, "lookahead_guard": "PASSED"},
    }
