import math
from typing import Any, Dict, List
import numpy as np
import pandas as pd


def run_strategy_backtest(
    symbol: str,
    ohlcv: List[Dict[str, Any]],
    strategy: str = "SMA_CROSSOVER",
    initial_capital: float = 500000.0,
    stop_loss_pct: float = 4.0,
    take_profit_pct: float = 9.0,
    brokerage_bps: float = 10.0,
    slippage_bps: float = 8.0,
) -> Dict[str, Any]:
    df = pd.DataFrame(ohlcv).copy()
    closes = df["close"].astype(float).values
    dates = df["ts"].astype(str).values
    n = len(closes)

    s_close = pd.Series(closes)
    ema12 = s_close.ewm(span=12, adjust=False).mean().values
    ema26 = s_close.ewm(span=26, adjust=False).mean().values
    sma20 = s_close.rolling(20, min_periods=1).mean().values
    sma50 = s_close.rolling(50, min_periods=1).mean().values
    bb_std = s_close.rolling(20, min_periods=1).std().fillna(0).values

    delta = s_close.diff()
    gain = delta.clip(lower=0).ewm(alpha=1/14, min_periods=1, adjust=False).mean()
    loss = (-delta.clip(upper=0)).ewm(alpha=1/14, min_periods=1, adjust=False).mean()
    rsi = (100 - (100 / (1 + gain / loss.replace(0, np.nan)))).fillna(50.0).values

    cost_rate = (brokerage_bps + slippage_bps) / 10000.0

    cash = initial_capital
    shares = 0
    entry_price = 0.0
    entry_date = ""
    trades = []
    equity_curve = []
    buy_hold_shares = initial_capital / closes[0]

    for i in range(1, n):
        price = closes[i]
        buy_signal = False
        sell_signal = False

        if strategy == "SMA_CROSSOVER":
            buy_signal = ema12[i] > sma50[i] and ema12[i - 1] <= sma50[i - 1]
            sell_signal = ema12[i] < sma50[i] and ema12[i - 1] >= sma50[i - 1]
        elif strategy == "RSI_MEAN_REVERSION":
            buy_signal = rsi[i] < 38.0
            sell_signal = rsi[i] > 66.0
        elif strategy == "MACD_MOMENTUM":
            macd = ema12 - ema26
            sig = pd.Series(macd).ewm(span=9, adjust=False).mean().values
            buy_signal = macd[i] > sig[i] and macd[i - 1] <= sig[i - 1]
            sell_signal = macd[i] < sig[i] and macd[i - 1] >= sig[i - 1]
        elif strategy == "BOLLINGER_BREAKOUT":
            upper = sma20 + 1.8 * bb_std
            buy_signal = price > upper[i] and closes[i - 1] <= upper[i - 1]
            sell_signal = price < sma20[i]
        else:
            buy_signal = (ema12[i] > ema26[i]) and (45 <= rsi[i] <= 68)
            sell_signal = (ema12[i] < ema26[i]) or (rsi[i] > 74)

        if shares > 0:
            pnl_pct = ((price - entry_price) / entry_price) * 100.0
            if pnl_pct <= -stop_loss_pct or pnl_pct >= take_profit_pct or sell_signal:
                exec_price = price * (1.0 - cost_rate)
                proceeds = shares * exec_price
                net_pnl = proceeds - (shares * entry_price)
                trades.append({
                    "entry_date": entry_date,
                    "exit_date": dates[i],
                    "entry_price": round(entry_price, 2),
                    "exit_price": round(exec_price, 2),
                    "shares": shares,
                    "net_pnl": round(net_pnl, 2),
                    "return_pct": round(((exec_price - entry_price) / entry_price) * 100.0, 2),
                    "exit_reason": "Stop-Loss" if pnl_pct <= -stop_loss_pct else ("Take-Profit" if pnl_pct >= take_profit_pct else "Signal Exit"),
                })
                cash += proceeds
                shares = 0
                entry_price = 0.0

        elif buy_signal and cash > price * 2:
            exec_price = price * (1.0 + cost_rate)
            qty = int((cash * 0.98) // exec_price)
            if qty > 0:
                shares = qty
                entry_price = exec_price
                entry_date = dates[i]
                cash -= qty * exec_price

        total_eq = cash + shares * price
        bh_eq = buy_hold_shares * price
        equity_curve.append({
            "date": dates[i],
            "strategy_equity": round(total_eq, 2),
            "benchmark_equity": round(bh_eq, 2),
        })

    final_equity = equity_curve[-1]["strategy_equity"] if equity_curve else initial_capital
    bh_final = equity_curve[-1]["benchmark_equity"] if equity_curve else initial_capital

    total_ret_pct = ((final_equity - initial_capital) / initial_capital) * 100.0
    bh_ret_pct = ((bh_final - initial_capital) / initial_capital) * 100.0
    years = max(n / 252.0, 0.1)
    cagr_pct = (((final_equity / initial_capital) ** (1.0 / years)) - 1.0) * 100.0

    eq_series = pd.Series([e["strategy_equity"] for e in equity_curve])
    daily_rets = eq_series.pct_change().dropna()
    sharpe = float((daily_rets.mean() / (daily_rets.std() + 1e-8)) * math.sqrt(252)) if len(daily_rets) > 2 else 0.0
    downside = daily_rets[daily_rets < 0]
    sortino = float((daily_rets.mean() / (downside.std() + 1e-8)) * math.sqrt(252)) if len(downside) > 1 else sharpe

    running_max = eq_series.cummax()
    drawdowns = ((eq_series - running_max) / running_max) * 100.0
    max_dd_pct = float(drawdowns.min()) if len(drawdowns) else 0.0

    wins = [t for t in trades if t["net_pnl"] > 0]
    losses = [t for t in trades if t["net_pnl"] <= 0]
    win_rate = (len(wins) / len(trades) * 100.0) if trades else 0.0
    gross_profit = sum(t["net_pnl"] for t in wins)
    gross_loss = abs(sum(t["net_pnl"] for t in losses)) or 1.0
    profit_factor = gross_profit / gross_loss

    return {
        "symbol": symbol,
        "strategy": strategy,
        "initial_capital": initial_capital,
        "final_equity": round(final_equity, 2),
        "total_return_pct": round(total_ret_pct, 2),
        "benchmark_return_pct": round(bh_ret_pct, 2),
        "cagr_pct": round(cagr_pct, 2),
        "sharpe_ratio": round(sharpe, 2),
        "sortino_ratio": round(sortino, 2),
        "max_drawdown_pct": round(max_dd_pct, 2),
        "win_rate_pct": round(win_rate, 1),
        "profit_factor": round(profit_factor, 2),
        "total_trades": len(trades),
        "cost_assumptions": f"Brokerage & STT: {brokerage_bps} bps | Slippage: {slippage_bps} bps | SL: {stop_loss_pct}% | TP: {take_profit_pct}%",
        "disclaimer": "Historical backtest simulation only; past strategy performance does not guarantee future returns.",
        "equity_curve": equity_curve[::2],
        "trades": trades[-15:],
    }
