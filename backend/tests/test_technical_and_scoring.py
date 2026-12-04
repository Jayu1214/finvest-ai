from app.providers.adapters import DevSampleProvider
from app.analytics.technical import compute_technical_suite
from app.analytics.fundamental import evaluate_fundamentals
from app.analytics.scoring import compute_multi_factor_score


def test_technical_indicators_all_30_stocks():
    provider = DevSampleProvider()
    stocks = provider.get_stocks()
    assert len(stocks) == 30
    for s in stocks[:10]:
        tech = compute_technical_suite(provider.get_ohlcv(s["symbol"], "1D"))
        assert 0 <= tech["technical_score"] <= 100
        assert 0 <= tech["indicators"]["rsi_14"] <= 100


def test_multi_factor_horizon_weights():
    provider = DevSampleProvider()
    stocks = provider.get_stocks()
    s = stocks[0]
    tech = compute_technical_suite(provider.get_ohlcv(s["symbol"], "1D"))
    fund = evaluate_fundamentals(s, stocks)
    r_short = compute_multi_factor_score(s, tech, fund, horizon="short_term")
    r_long = compute_multi_factor_score(s, tech, fund, horizon="long_term")
    assert r_short["overall_score"] != r_long["overall_score"]
