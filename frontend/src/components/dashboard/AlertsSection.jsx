import { useState } from "react";

import DashboardPanel from "./DashboardPanel.jsx";
import ResourceState from "./ResourceState.jsx";

const PAGE_SIZES = [10, 25, 50];

function formatTimestamp(value) {
  if (typeof value !== "string" || !value) {
    return "—";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function displayText(value) {
  return typeof value === "string" && value.trim() ? value : "Unavailable";
}

function formatTemperature(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? `${value.toFixed(2)} °C`
    : "—";
}

function getSeverityClass(value) {
  if (typeof value !== "string") {
    return "unavailable";
  }
  const severity = value.trim().toLowerCase();
  return ["critical", "warning", "info"].includes(severity)
    ? severity
    : severity
      ? "other"
      : "unavailable";
}

function getStatusClass(value) {
  return ["open", "acknowledged", "resolved"].includes(value)
    ? value
    : "unavailable";
}

function getFilterOptions(records, field) {
  const values = new Map();
  records.forEach((alert) => {
    const value = alert[field];
    if (typeof value === "string" && value.trim()) {
      const label = value.trim();
      const normalized = label.toLowerCase();
      if (!values.has(normalized)) {
        values.set(normalized, label);
      }
    }
  });
  return Array.from(values.entries()).sort((left, right) =>
    left[1].localeCompare(right[1]),
  );
}

function searchableText(value) {
  return typeof value === "string" || typeof value === "number"
    ? String(value).toLocaleLowerCase()
    : "";
}

function AlertDetails({ alert }) {
  return (
    <details className="alert-detail-disclosure">
      <summary>Full details</summary>
      <div className="alert-detail-content">
        <p>{displayText(alert.message)}</p>
        <dl>
          <div>
            <dt>Source</dt>
            <dd>{displayText(alert.source)}</dd>
          </div>
          <div>
            <dt>Metric</dt>
            <dd>{displayText(alert.metric)}</dd>
          </div>
          <div>
            <dt>Measured</dt>
            <dd>{formatTemperature(alert.measured_temperature_c)}</dd>
          </div>
          <div>
            <dt>Threshold</dt>
            <dd>{formatTemperature(alert.threshold_c)}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{formatTimestamp(alert.created_at)}</dd>
          </div>
          <div>
            <dt>Updated</dt>
            <dd>{formatTimestamp(alert.updated_at)}</dd>
          </div>
        </dl>
      </div>
    </details>
  );
}

export default function AlertsSection({
  alerts,
  actionError,
  actionSuccess,
  onRetry,
  onStatusChange,
  updatingAlertId,
}) {
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [page, setPage] = useState(0);
  const records = Array.isArray(alerts?.data)
    ? alerts.data.filter(
        (alert) =>
          alert && typeof alert === "object" && !Array.isArray(alert),
      )
    : null;
  const state =
    alerts?.status === "loading" || alerts?.status === "error"
      ? alerts.status
      : records?.length
        ? "success"
        : "empty";
  const severityOptions = records ? getFilterOptions(records, "severity") : [];
  const statusOptions = records ? getFilterOptions(records, "status") : [];
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredRecords =
    records?.filter((alert) => {
      const matchesSearch =
        !normalizedSearch ||
        [alert.id, alert.metric, alert.source, alert.message].some((value) =>
          searchableText(value).includes(normalizedSearch),
        );
      const matchesSeverity =
        !severityFilter ||
        searchableText(alert.severity) === severityFilter;
      const matchesStatus = !statusFilter || alert.status === statusFilter;
      return matchesSearch && matchesSeverity && matchesStatus;
    }) ?? [];
  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const visiblePage = Math.min(page, pageCount - 1);
  const visibleRecords = filteredRecords.slice(
    visiblePage * pageSize,
    (visiblePage + 1) * pageSize,
  );
  const rangeStart = filteredRecords.length ? visiblePage * pageSize + 1 : 0;
  const rangeEnd = Math.min(
    (visiblePage + 1) * pageSize,
    filteredRecords.length,
  );
  const hasActiveFilters = Boolean(search || severityFilter || statusFilter);

  function clearFilters() {
    setSearch("");
    setSeverityFilter("");
    setStatusFilter("");
    setPage(0);
  }

  return (
    <DashboardPanel
      id="cooling-alerts"
      className="alerts-history-panel"
      title="Alert history"
      description="Search and filter the full alert history returned by the paginated API."
    >
      {actionError && (
        <p className="inline-error" role="alert">
          {actionError}
        </p>
      )}
      {actionSuccess && (
        <p className="alert-action-success" role="status">
          {actionSuccess}
        </p>
      )}
      <ResourceState
        status={state}
        error={alerts?.error}
        onRetry={onRetry}
        emptyMessage="No cooling alerts have been recorded."
      >
        {state === "success" && records && (
          <>
            <div className="alert-filter-bar">
              <label className="alert-search-field">
                <span>Search alerts</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(0);
                  }}
                  placeholder="ID, metric, source or message"
                />
              </label>
              <label className="alert-filter-field">
                <span>Severity</span>
                <select
                  value={severityFilter}
                  onChange={(event) => {
                    setSeverityFilter(event.target.value);
                    setPage(0);
                  }}
                >
                  <option value="">All severities</option>
                  {severityOptions.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="alert-filter-field">
                <span>Status</span>
                <select
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setPage(0);
                  }}
                >
                  <option value="">All statuses</option>
                  {statusOptions.map(([value, label]) => (
                    <option key={value} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="alert-filter-field alert-page-size">
                <span>Rows per page</span>
                <select
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(0);
                  }}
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
                className="alert-clear-filters"
                onClick={clearFilters}
                disabled={!hasActiveFilters}
              >
                Clear filters
              </button>
            </div>
            <p className="alert-result-count" aria-live="polite">
              Showing {rangeStart}–{rangeEnd} of {filteredRecords.length}{" "}
              matching alerts · {records.length} total
            </p>
            {visibleRecords.length ? (
              <div className="table-scroll">
                <table className="data-table alert-table">
                  <thead>
                    <tr>
                      <th scope="col">Alert ID</th>
                      <th scope="col">Metric</th>
                      <th scope="col">Source</th>
                      <th scope="col">Severity</th>
                      <th scope="col">Status</th>
                      <th scope="col">Message</th>
                      <th scope="col">Measured</th>
                      <th scope="col">Threshold</th>
                      <th scope="col">Created</th>
                      <th scope="col">Updated</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRecords.map((alert, index) => {
                      const status = alert.status;
                      const canAcknowledge = status === "open";
                      const canResolve =
                        status === "open" || status === "acknowledged";
                      const isUpdating = updatingAlertId === alert.id;
                      const key =
                        alert.id ?? `${alert.metric}-${alert.created_at}-${index}`;

                      return (
                        <tr key={key}>
                          <td>{alert.id ?? "—"}</td>
                          <td>{displayText(alert.metric)}</td>
                          <td>{displayText(alert.source)}</td>
                          <td>
                            <span
                              className={`severity-badge severity-${getSeverityClass(alert.severity)}`}
                            >
                              {displayText(alert.severity)}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`status-badge status-${getStatusClass(status)}`}
                            >
                              {displayText(status)}
                            </span>
                          </td>
                          <td>
                            <span className="alert-message">
                              {displayText(alert.message)}
                            </span>
                            <AlertDetails alert={alert} />
                          </td>
                          <td>{formatTemperature(alert.measured_temperature_c)}</td>
                          <td>{formatTemperature(alert.threshold_c)}</td>
                          <td>{formatTimestamp(alert.created_at)}</td>
                          <td>{formatTimestamp(alert.updated_at)}</td>
                          <td>
                            <div className="alert-action-buttons">
                              {alert.id != null &&
                              (canAcknowledge || canResolve) ? (
                                <>
                                  {canAcknowledge && (
                                    <button
                                      type="button"
                                      className="alert-action-button action-acknowledge"
                                      disabled={updatingAlertId !== null}
                                      onClick={() =>
                                        onStatusChange(alert.id, "acknowledged")
                                      }
                                    >
                                      {isUpdating ? "Updating…" : "Acknowledge"}
                                    </button>
                                  )}
                                  {canResolve && (
                                    <button
                                      type="button"
                                      className="alert-action-button action-resolve"
                                      disabled={updatingAlertId !== null}
                                      onClick={() =>
                                        onStatusChange(alert.id, "resolved")
                                      }
                                    >
                                      {isUpdating ? "Updating…" : "Resolve"}
                                    </button>
                                  )}
                                </>
                              ) : (
                                <span className="table-subtext">
                                  No actions available
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="alert-filter-empty">
                <p>No alerts match the current filters.</p>
                <button
                  type="button"
                  className="alert-clear-filters"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              </div>
            )}
            <div className="alert-pagination">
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
                  onClick={() =>
                    setPage(Math.min(pageCount - 1, visiblePage + 1))
                  }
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
