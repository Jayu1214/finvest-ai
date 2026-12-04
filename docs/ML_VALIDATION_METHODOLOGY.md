# ML Forecasting & Walk-Forward Validation Methodology (`FINVEST-ENS-v2.1.0`)

1. **Candidate Model Families**:
   - Statistical: `ARIMA / Holt-Winters` regularized autoregressive trend model
   - Machine Learning: `Random Forest`, `XGBoost / Gradient Boosting`, `Support Vector Regression (SVR)`
   - Deep Learning Kernel: `LSTM / Temporal Kernel`
2. **Leakage Prevention**: Chronological `78% / 22%` walk-forward out-of-sample split; zero random shuffling of time series.
3. **Ensemble Weighting**: Inverse out-of-sample RMSE weighting benchmarked against `Naive Persistence` and `Buy-and-Hold`.
4. **Uncertainty Cones**: `68%` and `95%` confidence intervals scaled by conditional return volatility over $\sqrt{T}$ horizons.
