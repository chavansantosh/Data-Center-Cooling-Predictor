import DashboardPanel from "./DashboardPanel.jsx";
import ResourceState from "./ResourceState.jsx";

function formatTimestamp(value) {
  if (typeof value !== "string" || !value) {
    return "—";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

export function formatForecastTemperature(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? `${value.toFixed(2)} °C`
    : "—";
}

function ForecastValue({ horizon, label, value }) {
  return (
    <div className={`forecast-value forecast-value-${horizon}`}>
      <span>{label}</span>
      <strong>{formatForecastTemperature(value)}</strong>
    </div>
  );
}

export default function LatestForecastPanel({ latest, onRetry, compact = false }) {
  return (
    <DashboardPanel
      className={
        compact
          ? "latest-summary-panel"
          : "latest-summary-panel latest-summary-panel-predictions"
      }
      title="Latest saved forecast"
      description={
        compact
          ? "Predicted inlet temperatures returned by the forecasting API."
          : undefined
      }
    >
      <ResourceState
        status={latest.status}
        error={latest.error}
        onRetry={onRetry}
        emptyMessage="No saved forecast is available."
      >
        {latest.status === "success" && latest.data && (
          <div className="latest-forecast">
            <div className="forecast-value-grid">
              <ForecastValue
                horizon="30"
                label={
                  compact
                    ? "30-minute predicted inlet temperature"
                    : "30-minute forecast"
                }
                value={latest.data.forecast_30m_c}
              />
              <ForecastValue
                horizon="60"
                label={
                  compact
                    ? "60-minute predicted inlet temperature"
                    : "60-minute forecast"
                }
                value={latest.data.forecast_60m_c}
              />
            </div>
            <div className="forecast-metadata">
              <div>
                <span>{compact ? "Forecast created" : "Prediction created"}</span>
                <strong>{formatTimestamp(latest.data.created_at)}</strong>
              </div>
              <div>
                <span>Historical input range</span>
                <strong>
                  {formatTimestamp(latest.data.history_start)}
                  {compact ? (
                    " — "
                  ) : (
                    <span
                      className="forecast-range-separator"
                      aria-hidden="true"
                    >
                      {" — "}
                    </span>
                  )}
                  {formatTimestamp(latest.data.history_end)}
                </strong>
              </div>
            </div>
          </div>
        )}
      </ResourceState>
    </DashboardPanel>
  );
}
