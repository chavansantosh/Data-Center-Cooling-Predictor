import { useState } from "react";

import DashboardPanel from "./DashboardPanel.jsx";
import { formatForecastTemperature } from "./LatestForecastPanel.jsx";
import ResourceState from "./ResourceState.jsx";

const PAGE_SIZES = [10, 25, 50];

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

function formatId(value) {
  return typeof value === "string" ||
    (typeof value === "number" && Number.isFinite(value))
    ? String(value)
    : "—";
}

function searchableText(prediction) {
  return [
    formatId(prediction.id),
    typeof prediction.created_at === "string" ? prediction.created_at : "",
    formatTimestamp(prediction.created_at),
  ]
    .join(" ")
    .toLocaleLowerCase();
}

function compareDates(left, right, direction) {
  const leftTime = new Date(left.prediction.created_at).getTime();
  const rightTime = new Date(right.prediction.created_at).getTime();
  const leftValid = Number.isFinite(leftTime);
  const rightValid = Number.isFinite(rightTime);

  if (leftValid !== rightValid) {
    return leftValid ? -1 : 1;
  }
  if (leftValid && leftTime !== rightTime) {
    return direction * (leftTime - rightTime);
  }
  return left.originalIndex - right.originalIndex;
}

function compareTemperatures(left, right, field, direction) {
  const leftValue = left.prediction[field];
  const rightValue = right.prediction[field];
  const leftValid = typeof leftValue === "number" && Number.isFinite(leftValue);
  const rightValid =
    typeof rightValue === "number" && Number.isFinite(rightValue);

  if (leftValid !== rightValid) {
    return leftValid ? -1 : 1;
  }
  if (leftValid && leftValue !== rightValue) {
    return direction * (leftValue - rightValue);
  }
  return left.originalIndex - right.originalIndex;
}

function PredictionDetails({ prediction }) {
  return (
    <details className="prediction-row-details">
      <summary>Details</summary>
      <dl>
        <div>
          <dt>Prediction created</dt>
          <dd>{formatTimestamp(prediction.created_at)}</dd>
        </div>
        <div>
          <dt>Historical input start</dt>
          <dd>{formatTimestamp(prediction.history_start)}</dd>
        </div>
        <div>
          <dt>Historical input end</dt>
          <dd>{formatTimestamp(prediction.history_end)}</dd>
        </div>
        <div>
          <dt>30-minute forecast</dt>
          <dd>{formatForecastTemperature(prediction.forecast_30m_c)}</dd>
        </div>
        <div>
          <dt>60-minute forecast</dt>
          <dd>{formatForecastTemperature(prediction.forecast_60m_c)}</dd>
        </div>
      </dl>
    </details>
  );
}

export default function PredictionHistoryTable({ history, onRetry }) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [page, setPage] = useState(0);
  const records = Array.isArray(history.data)
    ? history.data.filter(
        (record) =>
          record &&
          typeof record === "object" &&
          !Array.isArray(record),
      )
    : null;
  const state =
    history.status === "loading" || history.status === "error"
      ? history.status
      : records?.length
        ? "success"
        : "empty";
  const latestRecord = records?.[0] ?? null;
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const matchingRecords = (records ?? [])
    .map((prediction, originalIndex) => ({ prediction, originalIndex }))
    .filter(
      ({ prediction }) =>
        !normalizedSearch || searchableText(prediction).includes(normalizedSearch),
    );
  const sortedRecords = [...matchingRecords].sort((left, right) => {
    if (sortBy === "oldest") {
      return compareDates(left, right, 1);
    }
    if (sortBy === "forecast30-asc") {
      return compareTemperatures(left, right, "forecast_30m_c", 1);
    }
    if (sortBy === "forecast30-desc") {
      return compareTemperatures(left, right, "forecast_30m_c", -1);
    }
    if (sortBy === "forecast60-asc") {
      return compareTemperatures(left, right, "forecast_60m_c", 1);
    }
    if (sortBy === "forecast60-desc") {
      return compareTemperatures(left, right, "forecast_60m_c", -1);
    }
    return left.originalIndex - right.originalIndex;
  });
  const pageCount = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const visiblePage = Math.min(page, pageCount - 1);
  const visibleRecords = sortedRecords.slice(
    visiblePage * pageSize,
    (visiblePage + 1) * pageSize,
  );
  const rangeStart = sortedRecords.length ? visiblePage * pageSize + 1 : 0;
  const rangeEnd = Math.min((visiblePage + 1) * pageSize, sortedRecords.length);

  function updateSearch(value) {
    setSearch(value);
    setPage(0);
  }

  function updateSort(value) {
    setSortBy(value);
    setPage(0);
  }

  function updatePageSize(value) {
    setPageSize(Number(value));
    setPage(0);
  }

  function clearSearch() {
    setSearch("");
    setPage(0);
  }

  return (
    <DashboardPanel
      className="prediction-history-panel"
      title="Prediction history"
      description="All saved forecasts, newest first by default. The API does not provide a forecast-type field, so records are not labeled as manual or historical."
    >
      <ResourceState
        status={state}
        error={history.error}
        onRetry={onRetry}
        emptyMessage="No saved prediction records are available."
      >
        {state === "success" && records && (
          <>
            <section
              className="prediction-history-overview"
              aria-label="Forecast history at a glance"
            >
              <div className="prediction-history-latest">
                <div className="prediction-history-summary-heading">
                  <div>
                    <span className="prediction-history-eyebrow">
                      LATEST SAVED FORECAST
                    </span>
                    <h3>
                      Prediction <span>{formatId(latestRecord?.id)}</span>
                    </h3>
                  </div>
                  <span className="prediction-latest-badge">
                    Latest record
                  </span>
                </div>

                <div className="prediction-history-horizons">
                  <div className="prediction-history-horizon prediction-horizon-30">
                    <span>30-minute forecast</span>
                    <strong>
                      {formatForecastTemperature(
                        latestRecord?.forecast_30m_c,
                      )}
                    </strong>
                    <small>
                      Estimated inlet temperature 30 minutes ahead.
                    </small>
                  </div>
                  <div className="prediction-history-horizon prediction-horizon-60">
                    <span>60-minute forecast</span>
                    <strong>
                      {formatForecastTemperature(
                        latestRecord?.forecast_60m_c,
                      )}
                    </strong>
                    <small>
                      Estimated inlet temperature 60 minutes ahead.
                    </small>
                  </div>
                </div>

                <dl className="prediction-history-timestamps">
                  <div>
                    <dt>Created</dt>
                    <dd>{formatTimestamp(latestRecord?.created_at)}</dd>
                  </div>
                  <div>
                    <dt>Historical input start</dt>
                    <dd>{formatTimestamp(latestRecord?.history_start)}</dd>
                  </div>
                  <div>
                    <dt>Historical input end</dt>
                    <dd>{formatTimestamp(latestRecord?.history_end)}</dd>
                  </div>
                </dl>
              </div>

              <aside className="prediction-history-explainer">
                <span className="prediction-history-eyebrow">
                  HOW TO READ THIS HISTORY
                </span>
                <p>
                  Created shows when the forecast was saved. Historical input
                  start and end show the sensor-data window used by the model.
                  These are forecasts generated from historical sensor data,
                  not live sensor readings.
                </p>
              </aside>
            </section>

            <div className="prediction-history-toolbar">
              <label className="prediction-history-search">
                <span>Search by prediction ID or creation date</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => updateSearch(event.target.value)}
                  placeholder="ID or date"
                />
              </label>
              <label>
                <span>Sort by</span>
                <select
                  value={sortBy}
                  onChange={(event) => updateSort(event.target.value)}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="forecast30-desc">30-minute: highest first</option>
                  <option value="forecast30-asc">30-minute: lowest first</option>
                  <option value="forecast60-desc">60-minute: highest first</option>
                  <option value="forecast60-asc">60-minute: lowest first</option>
                </select>
              </label>
              <label>
                <span>Rows per page</span>
                <select
                  value={pageSize}
                  onChange={(event) => updatePageSize(event.target.value)}
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="prediction-history-clear"
                onClick={clearSearch}
                disabled={!search}
              >
                Clear search
              </button>
            </div>

            <div className="prediction-history-meta" aria-live="polite">
              <span>
                Showing {rangeStart}–{rangeEnd} of {sortedRecords.length} matching
                records
              </span>
              <strong>{records.length} total records</strong>
            </div>

            {visibleRecords.length ? (
              <div className="table-scroll">
                <table className="data-table prediction-table">
                  <thead>
                    <tr>
                      <th scope="col">Prediction ID</th>
                      <th scope="col">Created date &amp; time</th>
                      <th
                        scope="col"
                        className="prediction-horizon-header prediction-horizon-30"
                      >
                        30-minute forecast
                      </th>
                      <th
                        scope="col"
                        className="prediction-horizon-header prediction-horizon-60"
                      >
                        60-minute forecast
                      </th>
                      <th scope="col">Historical input start</th>
                      <th scope="col">Historical input end</th>
                      <th scope="col">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRecords.map(({ prediction, originalIndex }) => (
                      <tr
                        key={
                          prediction.id ??
                          `${prediction.created_at}-${originalIndex}`
                        }
                        className={
                          prediction === latestRecord
                            ? "prediction-row-latest"
                            : undefined
                        }
                      >
                        <td>
                          <span className="prediction-table-id">
                            {formatId(prediction.id)}
                          </span>
                          {prediction === latestRecord && (
                            <span className="prediction-latest-badge">
                              Latest
                            </span>
                          )}
                        </td>
                        <td className="prediction-time-cell">
                          {formatTimestamp(prediction.created_at)}
                        </td>
                        <td className="prediction-temperature-cell prediction-horizon-30">
                          {formatForecastTemperature(
                            prediction.forecast_30m_c,
                          )}
                        </td>
                        <td className="prediction-temperature-cell prediction-horizon-60">
                          {formatForecastTemperature(
                            prediction.forecast_60m_c,
                          )}
                        </td>
                        <td className="prediction-time-cell">
                          {formatTimestamp(prediction.history_start)}
                        </td>
                        <td className="prediction-time-cell">
                          {formatTimestamp(prediction.history_end)}
                        </td>
                        <td>
                          <PredictionDetails prediction={prediction} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="prediction-history-empty">
                No prediction records match this search.
              </p>
            )}

            <div className="prediction-history-pagination">
              <span>
                Page {visiblePage + 1} of {pageCount}
              </span>
              <div>
                <button
                  type="button"
                  onClick={() => setPage(Math.max(0, visiblePage - 1))}
                  disabled={visiblePage === 0}
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage(Math.min(pageCount - 1, visiblePage + 1))}
                  disabled={visiblePage >= pageCount - 1}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </ResourceState>
    </DashboardPanel>
  );
}
