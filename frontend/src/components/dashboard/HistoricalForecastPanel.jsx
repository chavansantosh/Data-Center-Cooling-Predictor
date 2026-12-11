import DashboardPanel from "./DashboardPanel.jsx";
import { formatForecastTemperature } from "./LatestForecastPanel.jsx";

function formatTimestamp(value) {
  if (typeof value !== "string" || !value) {
    return "Unavailable";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function ForecastValue({ horizon, label, value }) {
  return (
    <div className={`forecast-value forecast-value-${horizon}`}>
      <span>{label}</span>
      <strong>{formatForecastTemperature(value)}</strong>
    </div>
  );
}

export default function HistoricalForecastPanel({
  forecast,
  onGenerate,
  predictionsMode = false,
}) {
  return (
    <DashboardPanel
      className="historical-panel"
      title="Historical forecast"
      description={
        predictionsMode
          ? "Generate a forecast from recorded 2019 data, not live sensor readings."
          : "Generated from recorded 2019 feature data; this is not a live sensor forecast."
      }
    >
      <span className="historical-data-badge">RECORDED 2019 DATA</span>
      <button
        type="button"
        className="historical-forecast-button"
        onClick={onGenerate}
        disabled={forecast.status === "loading"}
      >
        {forecast.status === "loading" ? (
          <>
            <span className="button-spinner" aria-hidden="true" />
            Generating forecast…
          </>
        ) : (
          <>
            Generate historical forecast
            <span aria-hidden="true">→</span>
          </>
        )}
      </button>
      {forecast.status === "error" && (
        <p className="inline-error" role="alert">
          {forecast.error}
        </p>
      )}
      {forecast.status === "success" && forecast.data && (
        <div className="historical-result">
          {predictionsMode ? (
            <div className="historical-result-heading">
              <div>
                <span
                  className="historical-result-indicator"
                  aria-hidden="true"
                />
                <strong>Generated forecast</strong>
              </div>
            </div>
          ) : (
            <div className="historical-result-heading">
              <strong>Forecast created</strong>
              <span>{formatTimestamp(forecast.data.created_at)}</span>
            </div>
          )}
          <div className="forecast-value-grid">
            <ForecastValue
              horizon="30"
              label={
                predictionsMode
                  ? "30-minute forecast"
                  : "30-minute predicted inlet temperature"
              }
              value={forecast.data.forecast_30m_c}
            />
            <ForecastValue
              horizon="60"
              label={
                predictionsMode
                  ? "60-minute forecast"
                  : "60-minute predicted inlet temperature"
              }
              value={forecast.data.forecast_60m_c}
            />
          </div>
          {predictionsMode ? (
            <div className="historical-metadata">
              <div>
                <span>Forecast created</span>
                <strong>{formatTimestamp(forecast.data.created_at)}</strong>
              </div>
              <div>
                <span>Historical input range</span>
                <strong>
                  {formatTimestamp(forecast.data.history_start)}
                  <span aria-hidden="true"> — </span>
                  {formatTimestamp(forecast.data.history_end)}
                </strong>
              </div>
            </div>
          ) : (
            <p className="historical-range">
              Historical input range:{" "}
              {formatTimestamp(forecast.data.history_start)}
              {" — "}
              {formatTimestamp(forecast.data.history_end)}
            </p>
          )}
        </div>
      )}
    </DashboardPanel>
  );
}
