from app.providers.adapters import DevSampleProvider
from app.ml.forecaster import generate_ensemble_forecast
from app.analytics.backtester import run_strategy_backtest


def test_ensemble_forecast_cones():
    provider = DevSampleProvider()
    ohlcv = provider.get_ohlcv("RELIANCE", "1D")
    fc = generate_ensemble_forecast("RELIANCE", ohlcv, horizon="30d")
    assert fc["interval_95"][0] < fc["interval_68"][0] < fc["predicted_central"] < fc["interval_68"][1] < fc["interval_95"][1]
    assert len(fc["models"]) == 5


def test_backtester_execution_and_costs():
    provider = DevSampleProvider()
    ohlcv = provider.get_ohlcv("TCS", "1D")
    bt = run_strategy_backtest("TCS", ohlcv, strategy="MACD_MOMENTUM", initial_capital=500000.0)
    assert bt["final_equity"] > 0
    assert len(bt["equity_curve"]) > 50
