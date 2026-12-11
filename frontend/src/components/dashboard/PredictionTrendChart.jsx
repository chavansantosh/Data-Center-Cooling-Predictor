import { useState } from "react";
import { Link } from "react-router-dom";

import DashboardPanel from "./DashboardPanel.jsx";
import { formatForecastTemperature } from "./LatestForecastPanel.jsx";
import ResourceState from "./ResourceState.jsx";

function formatAxisTime(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

function formatAxisDate(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp));
}

function formatAxisClock(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

function formatTooltipTime(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

function formatTemperature(value, precision = 1) {
  return Number.isFinite(value)
    ? `${value.toFixed(precision)} °C`
    : "Unavailable";
}

function getHorizonSummary(records, field) {
  const values = records
    .map((record) => record[field])
    .filter(Number.isFinite);

  if (!values.length) {
    return { latest: null, min: null, max: null, average: null };
  }

  const latest = [...records]
    .reverse()
    .find((record) => Number.isFinite(record[field]));
  const { min, max } = values.reduce(
    (summary, value) => ({
      min: Math.min(summary.min, value),
      max: Math.max(summary.max, value),
    }),
    { min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY },
  );
  const average = values.reduce((sum, value) => sum + value / values.length, 0);

  return {
    latest: latest[field],
    min,
    max,
    average,
  };
}

function formatPredictionId(value) {
  return typeof value === "number" || typeof value === "string"
    ? String(value)
    : "Unknown";
}

function normalizeRecords(records) {
  if (!Array.isArray(records)) {
    return [];
  }
  return records
    .filter(
      (record) =>
        record && typeof record === "object" && !Array.isArray(record),
    )
    .map((record) => ({
      id: record.id,
      timestamp:
        typeof record.created_at === "string" && record.created_at
          ? new Date(record.created_at).getTime()
          : Number.NaN,
      forecast30: record.forecast_30m_c,
      forecast60: record.forecast_60m_c,
    }))
    .filter(
      (record) =>
        Number.isFinite(record.timestamp) &&
        (Number.isFinite(record.forecast30) ||
          Number.isFinite(record.forecast60)),
    )
    .sort((left, right) => left.timestamp - right.timestamp);
}

function getLocalDateBoundary(value, inclusiveEnd = false) {
  if (!value) {
    return null;
  }
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return Number.NaN;
  }
  if (inclusiveEnd) {
    date.setDate(date.getDate() + 1);
  }
  return date.getTime();
}

export default function PredictionTrendChart({
  history,
  onRetry,
  compact = false,
  showInsufficientDataNotice = false,
  analyticsMode = false,
  showDateRangeFilter = false,
  showForecastNote = false,
  showOverviewAnalytics = false,
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const records = normalizeRecords(history.data);
  const latestRecord = records.reduce(
    (latest, record) =>
      latest === null || record.timestamp > latest.timestamp ? record : latest,
    null,
  );
  const dateRangeInvalid = Boolean(startDate && endDate && startDate > endDate);
  const startBoundary = getLocalDateBoundary(startDate);
  const endBoundary = getLocalDateBoundary(endDate, true);
  const filteredRecords = dateRangeInvalid
    ? []
    : records.filter(
        (record) =>
          (startBoundary === null ||
            (Number.isFinite(startBoundary) &&
              record.timestamp >= startBoundary)) &&
          (endBoundary === null ||
            (Number.isFinite(endBoundary) && record.timestamp < endBoundary)),
      );
  const resourceStatus =
    history.status === "success" && records.length === 0
      ? "empty"
      : history.status;
  const values = filteredRecords.flatMap((record) =>
    [record.forecast30, record.forecast60].filter(Number.isFinite),
  );
  const hasTrendLine = ["forecast30", "forecast60"].some(
    (field) =>
      filteredRecords.filter((record) => Number.isFinite(record[field])).length >
      1,
  );
  const bounds = values.reduce(
    (current, value) => ({
      min: Math.min(current.min, value),
      max: Math.max(current.max, value),
    }),
    { min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY },
  );
  const minValue = values.length ? bounds.min : 0;
  const maxValue = values.length ? bounds.max : 0;
  const range = maxValue - minValue;
  const padding =
    range > 0 ? range * 0.12 : Math.max(Math.abs(minValue) * 0.05, 0.5);
  const lowerBound = minValue - padding;
  const upperBound = maxValue + padding;
  const minTime = filteredRecords[0]?.timestamp ?? 0;
  const maxTime =
    filteredRecords[filteredRecords.length - 1]?.timestamp ?? minTime;
  const width = analyticsMode ? 1040 : 760;
  const height = analyticsMode ? 450 : 280;
  const chartPadding = analyticsMode
    ? { top: 28, right: 42, bottom: 88, left: 94 }
    : { top: 20, right: 24, bottom: 42, left: 62 };
  const plotWidth = width - chartPadding.left - chartPadding.right;
  const plotHeight = height - chartPadding.top - chartPadding.bottom;
  const timeRange = maxTime - minTime;

  function pointFor(record, value) {
    const x =
      filteredRecords.length === 1 || timeRange === 0
        ? chartPadding.left + plotWidth / 2
        : chartPadding.left +
          ((record.timestamp - minTime) / timeRange) * plotWidth;
    const y =
      chartPadding.top +
      ((upperBound - value) / (upperBound - lowerBound)) * plotHeight;
    return { x, y };
  }

  function getSeriesPoints(field) {
    const series = filteredRecords.filter((record) =>
      Number.isFinite(record[field]),
    );
    return series.map((record) => ({
      record,
      point: pointFor(record, record[field]),
    }));
  }

  function renderArea(field, className) {
    const points = getSeriesPoints(field);
    if (points.length < 2) {
      return null;
    }
    const baseline = height - chartPadding.bottom;
    const first = points[0].point;
    const last = points[points.length - 1].point;
    const path = [
      `M ${first.x} ${first.y}`,
      ...points.slice(1).map(({ point }) => `L ${point.x} ${point.y}`),
      `L ${last.x} ${baseline}`,
      `L ${first.x} ${baseline}`,
      "Z",
    ].join(" ");

    return <path className={`chart-area ${className}`} d={path} />;
  }

  function renderSeries(field, className, label) {
    const points = getSeriesPoints(field);
    if (!points.length) {
      return null;
    }

    const pointList = points
      .map(({ point }) => `${point.x},${point.y}`)
      .join(" ");
    return (
      <g key={field} className={className} aria-label={label}>
        {points.length > 1 && <polyline points={pointList} />}
        {points.map(({ record, point }) => {
          const isLatest = record === latestRecord;
          const tooltip = [
            `Prediction ID: ${formatPredictionId(record.id)}`,
            `Created: ${formatTooltipTime(record.timestamp)}`,
            `30-minute forecast: ${formatForecastTemperature(record.forecast30)}`,
            `60-minute forecast: ${formatForecastTemperature(record.forecast60)}`,
          ].join("\n");
          return (
            <g
              key={`${field}-${record.id ?? record.timestamp}`}
              className="chart-point"
              role={analyticsMode ? "img" : undefined}
              tabIndex={analyticsMode ? 0 : undefined}
              aria-label={analyticsMode ? tooltip.split("\n").join(". ") : undefined}
              onMouseEnter={
                analyticsMode
                  ? () => setHoveredPoint({ point, record })
                  : undefined
              }
              onMouseLeave={
                analyticsMode ? () => setHoveredPoint(null) : undefined
              }
              onFocus={
                analyticsMode
                  ? () => setHoveredPoint({ point, record })
                  : undefined
              }
              onBlur={
                analyticsMode ? () => setHoveredPoint(null) : undefined
              }
            >
              {analyticsMode && isLatest && (
                <circle
                  className="chart-latest-ring"
                  cx={point.x}
                  cy={point.y}
                  r={field === "forecast30" ? 9 : 7}
                />
              )}
              {field === "forecast60" && analyticsMode ? (
                <path
                  className="chart-point-diamond"
                  d={`M ${point.x} ${point.y - 5} L ${point.x + 5} ${point.y} L ${point.x} ${point.y + 5} L ${point.x - 5} ${point.y} Z`}
                />
              ) : (
                <circle
                  className="chart-point-circle"
                  cx={point.x}
                  cy={point.y}
                  r={analyticsMode ? (field === "forecast30" ? 4.5 : 3.5) : 3.5}
                />
              )}
              {!analyticsMode && (
                <title>
                  {`${formatAxisTime(record.timestamp)} · ${label}: ${formatTemperature(record[field])}`}
                </title>
              )}
            </g>
          );
        })}
      </g>
    );
  }

  const yTickCount = analyticsMode ? 6 : 4;
  const yTickValues = Array.from({ length: yTickCount }, (_, index) =>
    upperBound - ((upperBound - lowerBound) * index) / (yTickCount - 1),
  );
  const xTickCount = analyticsMode ? 5 : 2;
  const xTickValues =
    filteredRecords.length === 0
      ? []
      : timeRange === 0
        ? analyticsMode
          ? [{ timestamp: minTime, x: chartPadding.left + plotWidth / 2 }]
          : [
              { timestamp: minTime, x: chartPadding.left },
              { timestamp: maxTime, x: width - chartPadding.right },
            ]
        : Array.from({ length: xTickCount }, (_, index) => {
            const fraction = index / (xTickCount - 1);
            return {
              timestamp: minTime + timeRange * fraction,
              x: chartPadding.left + plotWidth * fraction,
            };
          });
  const latestVisible =
    latestRecord !== null && filteredRecords.includes(latestRecord);
  const firstVisible = filteredRecords[0] ?? null;
  const lastVisible = filteredRecords[filteredRecords.length - 1] ?? null;
  const forecast30Summary = getHorizonSummary(filteredRecords, "forecast30");
  const forecast60Summary = getHorizonSummary(filteredRecords, "forecast60");
  const recentRecords = [...filteredRecords].reverse().slice(0, 5);
  const tooltipWidth = 250;
  const tooltipHeight = 112;
  let tooltipPosition = null;
  if (analyticsMode && hoveredPoint) {
    let x = hoveredPoint.point.x + 14;
    if (x + tooltipWidth > width - chartPadding.right) {
      x = hoveredPoint.point.x - tooltipWidth - 14;
    }
    x = Math.max(chartPadding.left + 4, x);

    let y = hoveredPoint.point.y - tooltipHeight - 14;
    if (y < chartPadding.top) {
      y = hoveredPoint.point.y + 14;
    }
    y = Math.min(height - chartPadding.bottom - tooltipHeight, y);
    tooltipPosition = { x, y };
  }

  return (
    <DashboardPanel
      className={`trend-panel${compact ? " trend-panel-compact" : ""}${analyticsMode ? " trend-panel-analytics" : ""}`}
      title={showOverviewAnalytics ? "Forecast analytics" : "Prediction trend"}
      description={
        showOverviewAnalytics
          ? "Saved 30- and 60-minute inlet-temperature forecasts, with record-level insights."
          : "Saved forecasts over time, plotted from returned prediction records."
      }
      action={
        showOverviewAnalytics ? (
          <Link className="panel-link" to="/dashboard/predictions">
            View full history
          </Link>
        ) : undefined
      }
    >
      {showDateRangeFilter && (
        <div className="trend-date-filter">
          <div className="trend-date-filter-heading">
            <strong>Creation date</strong>
            <span>Filter plotted forecasts</span>
          </div>
          <label>
            <span>From</span>
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => {
                setStartDate(event.target.value);
                setHoveredPoint(null);
              }}
            />
          </label>
          <label>
            <span>To</span>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => {
                setEndDate(event.target.value);
                setHoveredPoint(null);
              }}
            />
          </label>
          <button
            type="button"
            className="trend-clear-range"
            onClick={() => {
              setStartDate("");
              setEndDate("");
              setHoveredPoint(null);
            }}
            disabled={!startDate && !endDate}
          >
            Clear dates
          </button>
        </div>
      )}
      {dateRangeInvalid && (
        <p className="trend-filter-error" role="alert">
          The start date must be on or before the end date.
        </p>
      )}
      {showForecastNote && (
        <p className="chart-forecast-note">
          This chart shows saved model forecasts, not actual measured sensor
          temperatures.
        </p>
      )}
      <ResourceState
        status={resourceStatus}
        error={history.error}
        onRetry={onRetry}
        emptyMessage="No valid timestamped forecast records are available to chart."
      >
        {filteredRecords.length === 0 ? (
          <p className="trend-filter-empty">
            {dateRangeInvalid
              ? "Choose a valid date range to view saved forecasts."
              : "No saved forecasts match this creation date range."}
          </p>
        ) : (
          <>
            <div className="chart-legend">
              <span>
                <i className="chart-key chart-key-30" aria-hidden="true" />
                30-minute forecast
              </span>
              <span>
                <i className="chart-key chart-key-60" aria-hidden="true" />
                60-minute forecast
              </span>
              {analyticsMode && latestVisible && (
                <span>
                  <i className="chart-key-latest" aria-hidden="true" />
                  Latest saved prediction
                </span>
              )}
            </div>
            <div className="trend-chart-scroll">
              <svg
                className="trend-chart"
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label={`Prediction trend with ${filteredRecords.length} valid saved forecast records`}
              >
                {analyticsMode && (
                  <defs>
                    <linearGradient
                      id="prediction-trend-fill-30"
                      x1="0"
                      x2="0"
                      y1="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--arctic-cobalt)"
                        stopOpacity="0.18"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--arctic-cobalt)"
                        stopOpacity="0.01"
                      />
                    </linearGradient>
                    <linearGradient
                      id="prediction-trend-fill-60"
                      x1="0"
                      x2="0"
                      y1="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--arctic-teal)"
                        stopOpacity="0.15"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--arctic-teal)"
                        stopOpacity="0.01"
                      />
                    </linearGradient>
                  </defs>
                )}
                {yTickValues.map((value, index) => {
                  const y =
                    chartPadding.top + (plotHeight * index) / (yTickCount - 1);
                  return (
                    <g key={`y-${index}`}>
                      <line
                        className="chart-grid-line"
                        x1={chartPadding.left}
                        x2={width - chartPadding.right}
                        y1={y}
                        y2={y}
                      />
                      <text
                        className="chart-axis-label"
                        x={chartPadding.left - 12}
                        y={y + 4}
                        textAnchor="end"
                      >
                        {analyticsMode
                          ? `${value.toFixed(1)}°C`
                          : value.toFixed(1)}
                      </text>
                    </g>
                  );
                })}
                {xTickValues.map(({ timestamp, x }, index) => (
                  <g key={`x-${index}`}>
                    {analyticsMode && (
                      <line
                        className="chart-grid-line chart-grid-vertical"
                        x1={x}
                        x2={x}
                        y1={chartPadding.top}
                        y2={height - chartPadding.bottom}
                      />
                    )}
                    {analyticsMode && (
                      <line
                        className="chart-axis-tick"
                        x1={x}
                        x2={x}
                        y1={height - chartPadding.bottom}
                        y2={height - chartPadding.bottom + 5}
                      />
                    )}
                    <text
                      className="chart-axis-label chart-time-label"
                      x={x}
                      y={height - chartPadding.bottom + 22}
                      textAnchor={
                        xTickValues.length === 1
                          ? "middle"
                          : index === 0
                          ? "start"
                          : index === xTickValues.length - 1
                            ? "end"
                            : "middle"
                      }
                    >
                      {analyticsMode ? (
                        <>
                          <tspan x={x} dy="0">
                            {formatAxisDate(timestamp)}
                          </tspan>
                          <tspan x={x} dy="14">
                            {formatAxisClock(timestamp)}
                          </tspan>
                        </>
                      ) : (
                        formatAxisTime(timestamp)
                      )}
                    </text>
                  </g>
                ))}
                <line
                  className="chart-axis-line"
                  x1={chartPadding.left}
                  x2={chartPadding.left}
                  y1={chartPadding.top}
                  y2={height - chartPadding.bottom}
                />
                <line
                  className="chart-axis-line"
                  x1={chartPadding.left}
                  x2={width - chartPadding.right}
                  y1={height - chartPadding.bottom}
                  y2={height - chartPadding.bottom}
                />
                {analyticsMode && (
                  <>
                    {renderArea("forecast30", "chart-area-30")}
                    {renderArea("forecast60", "chart-area-60")}
                  </>
                )}
                {renderSeries(
                  "forecast30",
                  "chart-series chart-series-30",
                  "30-minute forecast",
                )}
                {renderSeries(
                  "forecast60",
                  "chart-series chart-series-60",
                  "60-minute forecast",
                )}
                {analyticsMode && hoveredPoint && tooltipPosition && (
                  <g
                    className="chart-svg-tooltip"
                    transform={`translate(${tooltipPosition.x} ${tooltipPosition.y})`}
                    aria-hidden="true"
                  >
                    <rect
                      width={tooltipWidth}
                      height={tooltipHeight}
                      rx="9"
                    />
                    <text className="chart-tooltip-id" x="14" y="20">
                      PREDICTION {formatPredictionId(hoveredPoint.record.id)}
                    </text>
                    <text className="chart-tooltip-time" x="14" y="38">
                      {formatTooltipTime(hoveredPoint.record.timestamp)}
                    </text>
                    <line x1="14" x2={tooltipWidth - 14} y1="49" y2="49" />
                    <text className="chart-tooltip-label" x="14" y="70">
                      30-minute forecast
                    </text>
                    <text
                      className="chart-tooltip-value chart-tooltip-value-30"
                      x={tooltipWidth - 14}
                      y="70"
                      textAnchor="end"
                    >
                      {formatForecastTemperature(
                        hoveredPoint.record.forecast30,
                      )}
                    </text>
                    <text className="chart-tooltip-label" x="14" y="94">
                      60-minute forecast
                    </text>
                    <text
                      className="chart-tooltip-value chart-tooltip-value-60"
                      x={tooltipWidth - 14}
                      y="94"
                      textAnchor="end"
                    >
                      {formatForecastTemperature(
                        hoveredPoint.record.forecast60,
                      )}
                    </text>
                  </g>
                )}
                <text
                  className="chart-unit-label"
                  transform={`translate(18 ${chartPadding.top + plotHeight / 2}) rotate(-90)`}
                  textAnchor="middle"
                >
                  {analyticsMode
                    ? "Temperature (°C)"
                    : "Forecast temperature (°C)"}
                </text>
                {analyticsMode && (
                  <text
                    className="chart-unit-label chart-x-axis-title"
                    x={chartPadding.left + plotWidth / 2}
                    y={height - 5}
                    textAnchor="middle"
                  >
                    Prediction creation time
                  </text>
                )}
              </svg>
            </div>
            <p className="chart-record-count">
              {filteredRecords.length} valid prediction{" "}
              {filteredRecords.length === 1 ? "record" : "records"}
              {analyticsMode ? " plotted" : ""}
            </p>
            {showInsufficientDataNotice && !hasTrendLine && (
              <p className="chart-insufficient-note">
                Not enough timestamped values per forecast horizon to draw a
                trend line; available records are shown as points.
              </p>
            )}
            {showOverviewAnalytics && firstVisible && lastVisible && (
              <section
                className="forecast-analytics-summary"
                aria-label="Forecast summary insights"
              >
                <div className="forecast-summary-overview">
                  <article className="forecast-summary-stat forecast-summary-count">
                    <span>Valid records</span>
                    <strong>{filteredRecords.length}</strong>
                  </article>
                  <article className="forecast-summary-stat forecast-summary-range">
                    <span>Prediction timestamps</span>
                    <div>
                      <small>Earliest</small>
                      <strong>{formatTooltipTime(firstVisible.timestamp)}</strong>
                    </div>
                    <div>
                      <small>Latest</small>
                      <strong>{formatTooltipTime(lastVisible.timestamp)}</strong>
                    </div>
                  </article>
                </div>
                <div className="forecast-summary-horizons">
                  {[
                    {
                      label: "30-minute forecast",
                      className: "forecast-horizon-30",
                      summary: forecast30Summary,
                    },
                    {
                      label: "60-minute forecast",
                      className: "forecast-horizon-60",
                      summary: forecast60Summary,
                    },
                  ].map(({ label, className, summary }) => (
                    <article
                      className={`forecast-horizon-summary ${className}`}
                      key={label}
                    >
                      <h3>{label}</h3>
                      <div className="forecast-horizon-latest">
                        <span>Latest</span>
                        <strong>
                          {formatForecastTemperature(summary.latest)}
                        </strong>
                      </div>
                      <dl>
                        <div>
                          <dt>Min</dt>
                          <dd>{formatTemperature(summary.min, 2)}</dd>
                        </div>
                        <div>
                          <dt>Max</dt>
                          <dd>{formatTemperature(summary.max, 2)}</dd>
                        </div>
                        <div>
                          <dt>Average</dt>
                          <dd>{formatTemperature(summary.average, 2)}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
                <div className="forecast-recent-activity">
                  <div className="forecast-recent-heading">
                    <div>
                      <span>RECENT ACTIVITY</span>
                      <h3>Latest saved forecasts</h3>
                    </div>
                  </div>
                  <div className="forecast-recent-table-scroll">
                    <table className="forecast-recent-table">
                      <thead>
                        <tr>
                          <th scope="col">Prediction timestamp</th>
                          <th scope="col">30-minute</th>
                          <th scope="col">60-minute</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentRecords.map((record) => (
                          <tr key={`${record.id ?? "prediction"}-${record.timestamp}`}>
                            <td>{formatTooltipTime(record.timestamp)}</td>
                            <td>{formatForecastTemperature(record.forecast30)}</td>
                            <td>{formatForecastTemperature(record.forecast60)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </ResourceState>
    </DashboardPanel>
  );
}
