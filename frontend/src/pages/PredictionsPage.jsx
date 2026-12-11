import { useCallback } from "react";

import DashboardPanel from "../components/dashboard/DashboardPanel.jsx";
import HistoricalForecastPanel from "../components/dashboard/HistoricalForecastPanel.jsx";
import LatestForecastPanel from "../components/dashboard/LatestForecastPanel.jsx";
import MetricCard from "../components/dashboard/MetricCard.jsx";
import PredictionHistoryTable from "../components/dashboard/PredictionHistoryTable.jsx";
import PredictionTrendChart from "../components/dashboard/PredictionTrendChart.jsx";
import ResourceState from "../components/dashboard/ResourceState.jsx";
import useDashboardResource from "../hooks/useDashboardResource.js";
import useHistoricalForecast from "../hooks/useHistoricalForecast.js";
import {
  getModelMetrics,
  getPredictionHistory,
} from "../services/dashboardApi.js";

const MODEL_LAYERS = [
  "Flatten",
  "Dense 128",
  "Dense 64",
  "Dense 32",
  "Dense 2",
];

export default function PredictionsPage() {
  const metrics = useDashboardResource(getModelMetrics);
  const history = useDashboardResource(getPredictionHistory, {
    responseType: "array",
  });

  const refreshAfterForecast = useCallback(
    () => history.reload({ showLoading: false }),
    [history.reload],
  );
  const historicalForecast = useHistoricalForecast(refreshAfterForecast);
  const predictionRecords = Array.isArray(history.data)
    ? history.data.filter(
        (record) =>
          record &&
          typeof record === "object" &&
          !Array.isArray(record),
      )
    : [];
  const predictionStatus =
    history.status === "success" && predictionRecords.length === 0
      ? "empty"
      : history.status;
  const latestPrediction = {
    status: predictionStatus,
    data: predictionRecords[0] ?? null,
    error: history.error,
  };

  return (
    <div className="dashboard-content detail-page predictions-page">
      <header className="page-heading predictions-heading">
        <div>
          <p className="section-eyebrow">ANN FORECASTS</p>
          <h2>Temperature Predictions</h2>
          <p>
            Review 30-minute and 60-minute inlet-temperature forecasts and
            model results. Forecasts use recorded historical data, not live
            sensor readings.
          </p>
        </div>
        <span className="historical-data-badge prediction-data-badge">
          RECORDED DATA · NOT LIVE
        </span>
      </header>

      <div className="predictions-top-grid">
        <HistoricalForecastPanel
          forecast={historicalForecast.forecast}
          onGenerate={historicalForecast.generate}
          predictionsMode
        />
        <LatestForecastPanel
          latest={latestPrediction}
          onRetry={history.retry}
        />
      </div>

      <DashboardPanel
        className="prediction-metrics-panel"
        title="Model evaluation metrics"
        description="Reported evaluation values for the 30-minute and 60-minute forecast horizons."
      >
        <ResourceState
          status={metrics.status}
          error={metrics.error}
          onRetry={metrics.retry}
          emptyMessage="Model evaluation metrics are unavailable."
        >
          {metrics.status === "success" && (
            <div className="metrics-horizon-groups">
              <section
                className="metrics-horizon-group metrics-horizon-group-30"
                aria-labelledby="metrics-horizon-30-title"
              >
                <header className="metrics-horizon-heading">
                  <span>FORECAST HORIZON</span>
                  <h3 id="metrics-horizon-30-title">30-minute</h3>
                </header>
                <div className="metrics-grid">
                  <MetricCard
                    label="Mean absolute error"
                    value={metrics.data?.forecast_30min?.mae}
                    unit="°C"
                  />
                  <MetricCard
                    label="Root mean squared error"
                    value={metrics.data?.forecast_30min?.rmse}
                    unit="°C"
                  />
                  <MetricCard
                    label="R² score"
                    value={metrics.data?.forecast_30min?.r2}
                    unit="Evaluation score"
                  />
                </div>
              </section>
              <section
                className="metrics-horizon-group metrics-horizon-group-60"
                aria-labelledby="metrics-horizon-60-title"
              >
                <header className="metrics-horizon-heading">
                  <span>FORECAST HORIZON</span>
                  <h3 id="metrics-horizon-60-title">60-minute</h3>
                </header>
                <div className="metrics-grid">
                  <MetricCard
                    label="Mean absolute error"
                    value={metrics.data?.forecast_60min?.mae}
                    unit="°C"
                  />
                  <MetricCard
                    label="Root mean squared error"
                    value={metrics.data?.forecast_60min?.rmse}
                    unit="°C"
                  />
                  <MetricCard
                    label="R² score"
                    value={metrics.data?.forecast_60min?.r2}
                    unit="Evaluation score"
                  />
                </div>
              </section>
            </div>
          )}
        </ResourceState>
      </DashboardPanel>

      <DashboardPanel
        className="prediction-model-panel"
        title="Model design & evaluation context"
        description="A compact view of the historical input window and ANN forecast path."
      >
        <div className="prediction-model-layout">
          <div>
            <span className="model-section-label">ANN ARCHITECTURE</span>
            <ol className="model-layer-flow" aria-label="ANN model layers">
              {MODEL_LAYERS.map((layer, index) => (
                <li key={layer}>
                  <span>{layer}</span>
                  {index < MODEL_LAYERS.length - 1 && (
                    <span className="model-layer-arrow" aria-hidden="true">
                      →
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </div>
          <dl className="model-context-grid">
            <div>
              <dt>Input window</dt>
              <dd>12 steps · 120 minutes</dd>
            </div>
            <div>
              <dt>Forecast horizons</dt>
              <dd>30 and 60 minutes</dd>
            </div>
            <div>
              <dt>Evaluation dataset</dt>
              <dd>10,094 historical test sequences</dd>
            </div>
          </dl>
        </div>
        <p className="model-context-note">
          Evaluation test sequences are distinct from the saved forecasts below;
          all forecast records shown here are returned by the application API.
        </p>
      </DashboardPanel>

      <PredictionTrendChart
        history={history}
        onRetry={history.retry}
        analyticsMode
        showDateRangeFilter
        showForecastNote
        showInsufficientDataNotice
      />
      <PredictionHistoryTable history={history} onRetry={history.retry} />
    </div>
  );
}
