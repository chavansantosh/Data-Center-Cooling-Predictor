import { useCallback } from "react";
import { Link } from "react-router-dom";

import AlertSummaryCards, {
  getAlertCounts,
} from "../components/dashboard/AlertSummaryCards.jsx";
import DashboardPanel from "../components/dashboard/DashboardPanel.jsx";
import HistoricalForecastPanel from "../components/dashboard/HistoricalForecastPanel.jsx";
import LatestForecastPanel, {
  formatForecastTemperature,
} from "../components/dashboard/LatestForecastPanel.jsx";
import PredictionTrendChart from "../components/dashboard/PredictionTrendChart.jsx";
import ResourceState from "../components/dashboard/ResourceState.jsx";
import SystemStatusSummary from "../components/dashboard/SystemStatusSummary.jsx";
import useDashboardResource from "../hooks/useDashboardResource.js";
import useHistoricalForecast from "../hooks/useHistoricalForecast.js";
import {
  getAlertHistory,
  getModelMetrics,
  getPredictionHistory,
  getSystemStatus,
} from "../services/dashboardApi.js";

const DATASET_FACTS = [
  { label: "Historical timestamps", value: "50,573" },
  { label: "Sensor columns per dataset", value: "3,312" },
  { label: "Source datasets", value: "3 HazardNet raw datasets" },
  { label: "Sampling interval", value: "10 minutes" },
  { label: "Model input features", value: "12 aggregate features" },
  { label: "Historical coverage", value: "Jan 14 – Dec 31, 2019" },
];

const MODEL_LAYERS = [
  "Flatten",
  "Dense 128",
  "Dense 64",
  "Dense 32",
  "Dense 2",
];

function formatMetric(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toFixed(3)
    : "—";
}

function HorizonSummary({ horizon, metrics }) {
  const horizonMetrics =
    horizon === "30" ? metrics?.forecast_30min : metrics?.forecast_60min;

  return (
    <article className={`horizon-summary-card horizon-summary-${horizon}`}>
      <div className="horizon-summary-heading">
        <span className="metric-horizon-dot" />
        <h3>{horizon}-minute forecast</h3>
      </div>
      <div className="horizon-summary-values">
        <div>
          <span>MAE</span>
          <strong>{formatMetric(horizonMetrics?.mae)}</strong>
          <small>°C</small>
        </div>
        <div>
          <span>RMSE</span>
          <strong>{formatMetric(horizonMetrics?.rmse)}</strong>
          <small>°C</small>
        </div>
        <div>
          <span>R²</span>
          <strong>{formatMetric(horizonMetrics?.r2)}</strong>
          <small>score</small>
        </div>
      </div>
    </article>
  );
}

function OverviewKpiCard({
  label,
  tone,
  status,
  value,
  unit,
  emptyValue,
  emptyDescription,
  emptyMessage,
  error,
  onRetry,
}) {
  const showEmptyValue = status === "empty" && emptyValue !== undefined;

  return (
    <article className={`overview-kpi-card overview-kpi-${tone}`}>
      <div className="overview-kpi-label">
        <span className="overview-kpi-mark" aria-hidden="true" />
        {label}
      </div>
      <div className="overview-kpi-content">
        {status === "loading" && (
          <span className="overview-kpi-state" role="status">
            Loading…
          </span>
        )}
        {status === "error" && (
          <div className="overview-kpi-error" role="alert">
            <span>{error || "Unable to load this value."}</span>
            {onRetry && (
              <button type="button" onClick={onRetry}>
                Retry
              </button>
            )}
          </div>
        )}
        {status === "empty" && !showEmptyValue && (
          <span className="overview-kpi-empty">{emptyMessage}</span>
        )}
        {(status === "success" || showEmptyValue) && (
          <>
            <strong className="overview-kpi-value">
              {showEmptyValue ? emptyValue : value}
            </strong>
            <span className="overview-kpi-unit">
              {showEmptyValue ? emptyDescription : unit}
            </span>
          </>
        )}
      </div>
    </article>
  );
}

export default function DashboardPage() {
  const metrics = useDashboardResource(getModelMetrics);
  const history = useDashboardResource(getPredictionHistory, {
    responseType: "array",
  });
  const alerts = useDashboardResource(getAlertHistory, {
    responseType: "array",
  });
  const systemStatus = useDashboardResource(getSystemStatus);

  const refreshAfterForecast = useCallback(
    () =>
      Promise.all([
        history.reload({ showLoading: false }),
        alerts.reload({ showLoading: false }),
      ]),
    [alerts.reload, history.reload],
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
  const alertCounts = getAlertCounts(alerts.data);

  return (
    <div className="dashboard-content overview-page">
      <section className="overview-hero" aria-labelledby="overview-hero-title">
        <div className="overview-hero-copy">
          <p className="section-eyebrow">OPERATIONS INTELLIGENCE</p>
          <h2 id="overview-hero-title">Data center cooling, made clearer.</h2>
          <p>
            Explore ANN forecasts, historical thermal patterns and
            backend-reported infrastructure health in one operational view.
          </p>
          <span className="overview-hero-note">
            <span aria-hidden="true" />
            Historical-data forecasts · Not live sensor readings
          </span>
        </div>
        <div className="overview-hero-media" aria-hidden="true">
          <img
            className="overview-hero-image"
            src="/images/data-center-hero.jpg"
            alt=""
          />
        </div>
      </section>

      <section className="dataset-intelligence" aria-labelledby="dataset-title">
        <div className="dataset-intelligence-heading">
          <div>
            <p className="section-eyebrow">DATA PROVENANCE</p>
            <h2 id="dataset-title">Historical dataset</h2>
          </div>
          <span className="dataset-period-badge">RECORDED ARCHIVE</span>
        </div>
        <dl className="dataset-facts-grid">
          {DATASET_FACTS.map(({ label, value }) => (
            <div className="dataset-fact" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <nav className="overview-quick-links" aria-label="Dashboard pages">
        <span className="overview-quick-label">QUICK ACCESS</span>
        <div className="overview-quick-link-list">
          <Link to="/dashboard/predictions">
            Predictions <span className="overview-quick-arrow">↗</span>
          </Link>
          <Link to="/dashboard/cooling-alerts">
            Cooling alerts <span className="overview-quick-arrow">↗</span>
          </Link>
          <Link to="/dashboard/system-status">
            System status <span className="overview-quick-arrow">↗</span>
          </Link>
        </div>
      </nav>

      <section className="overview-kpi-grid" aria-label="Key dashboard metrics">
        <OverviewKpiCard
          label="Latest 30-minute forecast"
          tone="30m"
          status={predictionStatus}
          value={formatForecastTemperature(
            latestPrediction.data?.forecast_30m_c,
          )}
          unit="Predicted inlet temperature"
          emptyMessage="No saved forecast"
          error={history.error}
          onRetry={history.retry}
        />
        <OverviewKpiCard
          label="Latest 60-minute forecast"
          tone="60m"
          status={predictionStatus}
          value={formatForecastTemperature(
            latestPrediction.data?.forecast_60m_c,
          )}
          unit="Predicted inlet temperature"
          emptyMessage="No saved forecast"
          error={history.error}
          onRetry={history.retry}
        />
        <OverviewKpiCard
          label="Total saved predictions"
          tone="predictions"
          status={predictionStatus}
          value={predictionRecords.length}
          unit="Records in full history"
          emptyValue="0"
          emptyDescription="No saved predictions"
          error={history.error}
          onRetry={history.retry}
        />
        <OverviewKpiCard
          label="Open alerts"
          tone="open-alerts"
          status={alerts.status}
          value={alertCounts.openCount}
          unit="Across full alert history"
          emptyValue="0"
          emptyDescription="No alert records"
          error={alerts.error}
          onRetry={alerts.retry}
        />
        <OverviewKpiCard
          label="Critical alerts"
          tone="critical-alerts"
          status={alerts.status}
          value={alertCounts.criticalCount}
          unit="Across full alert history"
          emptyValue="0"
          emptyDescription="No alert records"
          error={alerts.error}
          onRetry={alerts.retry}
        />
      </section>

      <section className="overview-model-grid" aria-label="Model intelligence">
        <DashboardPanel
          className="model-architecture-panel"
          title="Forecast model"
          description="ANN architecture and evaluation context."
        >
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
          <p className="model-context-note">
            Test-set sequences are evaluation data, separate from saved
            application forecasts.
          </p>
        </DashboardPanel>

        <DashboardPanel
          className="overview-metrics-panel"
          title="Model performance"
          description="Reported evaluation metrics for each forecast horizon."
          action={
            <Link className="panel-link" to="/dashboard/predictions">
              Full evaluation
            </Link>
          }
        >
          {metrics.status === "success" &&
            typeof metrics.data?.source === "string" && (
              <span className="data-source-badge">
                Evaluation report: {metrics.data.source}
              </span>
            )}
          <ResourceState
            status={metrics.status}
            error={metrics.error}
            onRetry={metrics.retry}
            emptyMessage="Model evaluation metrics are unavailable."
          >
            {metrics.status === "success" && (
              <div className="horizon-summary-grid">
                <HorizonSummary horizon="30" metrics={metrics.data} />
                <HorizonSummary horizon="60" metrics={metrics.data} />
              </div>
            )}
          </ResourceState>
        </DashboardPanel>
      </section>

      <div className="overview-layout">
        <div className="overview-primary">
          <LatestForecastPanel
            latest={latestPrediction}
            onRetry={history.retry}
            compact
          />
          <PredictionTrendChart
            history={history}
            onRetry={history.retry}
            compact
            analyticsMode
            showOverviewAnalytics
          />
        </div>
        <aside className="overview-secondary">
          <HistoricalForecastPanel
            forecast={historicalForecast.forecast}
            onGenerate={historicalForecast.generate}
          />
          <AlertSummaryCards
            alerts={alerts}
            onRetry={alerts.retry}
          />
          <SystemStatusSummary
            systemStatus={systemStatus}
            onRetry={systemStatus.retry}
          />
        </aside>
      </div>
    </div>
  );
}
