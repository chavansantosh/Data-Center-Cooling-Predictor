import { Link } from "react-router-dom";

import DashboardPanel from "./DashboardPanel.jsx";
import ResourceState from "./ResourceState.jsx";

export function getAlertRecords(data) {
  return Array.isArray(data)
    ? data.filter(
        (alert) =>
          alert && typeof alert === "object" && !Array.isArray(alert),
      )
    : null;
}

function getRecords(resource) {
  return getAlertRecords(resource?.data);
}

export function getAlertCounts(data) {
  const records = getAlertRecords(data) ?? [];
  const statusCounts = records.reduce(
    (counts, alert) => {
      if (alert.status === "open") {
        counts.openCount += 1;
      } else if (alert.status === "acknowledged") {
        counts.acknowledgedCount += 1;
      } else if (alert.status === "resolved") {
        counts.resolvedCount += 1;
      }
      if (
        typeof alert.severity === "string" &&
        alert.severity.trim().toLowerCase() === "critical"
      ) {
        counts.criticalCount += 1;
      }
      return counts;
    },
    {
      openCount: 0,
      acknowledgedCount: 0,
      resolvedCount: 0,
      criticalCount: 0,
    },
  );

  return statusCounts;
}

function getSeverityBreakdown(records) {
  const counts = new Map();

  records?.forEach((alert) => {
    if (typeof alert.severity !== "string" || !alert.severity.trim()) {
      return;
    }

    const label = alert.severity.trim();
    const key = label.toLowerCase();
    const current = counts.get(key) ?? { key, label, count: 0 };
    current.count += 1;
    counts.set(key, current);
  });

  const severityOrder = { critical: 0, warning: 1 };
  return Array.from(counts.values()).sort(
    (left, right) =>
      (severityOrder[left.key] ?? 2) - (severityOrder[right.key] ?? 2) ||
      left.label.localeCompare(right.label),
  );
}

function getStatusBreakdown(records) {
  const counts = new Map();

  records?.forEach((alert) => {
    if (typeof alert.status !== "string" || !alert.status.trim()) {
      return;
    }

    const label = alert.status.trim();
    const key = label.toLowerCase();
    const current = counts.get(key) ?? { key, label, count: 0 };
    current.count += 1;
    counts.set(key, current);
  });

  const statusOrder = { open: 0, acknowledged: 1, resolved: 2 };
  return Array.from(counts.values()).sort(
    (left, right) =>
      (statusOrder[left.key] ?? 3) - (statusOrder[right.key] ?? 3) ||
      left.label.localeCompare(right.label),
  );
}

function getStatusTone(status) {
  return ["open", "acknowledged", "resolved"].includes(status)
    ? status
    : "other";
}

function AlertStatusDistribution({ records }) {
  const breakdown = getStatusBreakdown(records);
  const total = breakdown.reduce((count, status) => count + status.count, 0);
  const radius = 39;
  const circumference = 2 * Math.PI * radius;
  const statusColors = {
    open: "#c8922e",
    acknowledged: "var(--arctic-cobalt)",
    resolved: "#39866b",
  };
  let offset = 0;

  return (
    <section className="alert-status-distribution">
      <div className="alert-visual-heading">
        <div>
          <h3>Status distribution</h3>
          <p>Returned alert records by current status.</p>
        </div>
        <span>{records.length} total</span>
      </div>
      {total ? (
        <div className="alert-status-chart">
          <div className="alert-donut-wrap">
            <svg
              className="alert-status-donut"
              viewBox="0 0 100 100"
              role="img"
              aria-label={`Status distribution for ${total} alerts with a reported status`}
            >
              <circle
                className="alert-donut-track"
                cx="50"
                cy="50"
                r={radius}
              />
              <g transform="rotate(-90 50 50)">
                {breakdown.map((status) => {
                  const segmentLength =
                    (status.count / total) * circumference;
                  const segment = (
                    <circle
                      key={status.key}
                      className={`alert-donut-segment status-segment-${getStatusTone(status.key)}`}
                      cx="50"
                      cy="50"
                      r={radius}
                      stroke={statusColors[status.key] ?? "#8b9daa"}
                      strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
                      strokeDashoffset={-offset}
                    >
                      <title>
                        {status.label}: {status.count}
                      </title>
                    </circle>
                  );
                  offset += segmentLength;
                  return segment;
                })}
              </g>
            </svg>
            <div className="alert-donut-center" aria-hidden="true">
              <strong>{total}</strong>
              <span>Statuses known</span>
            </div>
          </div>
          <ul className="alert-status-legend">
            {breakdown.map((status) => (
              <li key={status.key}>
                <span
                  className={`alert-status-legend-mark status-segment-${getStatusTone(status.key)}`}
                  aria-hidden="true"
                />
                <span>{status.label}</span>
                <strong>{status.count}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="alert-severity-empty">
          No alert status values were returned.
        </p>
      )}
    </section>
  );
}

export default function AlertSummaryCards({
  alerts,
  compact = false,
  onRetry,
}) {
  const records = getRecords(alerts);
  const state =
    alerts?.status === "loading" || alerts?.status === "error"
      ? alerts.status
      : records
        ? "success"
        : "empty";
  const {
    openCount,
    criticalCount,
    acknowledgedCount,
    resolvedCount,
  } = getAlertCounts(records);
  const severityBreakdown = getSeverityBreakdown(records);
  const severityTotal = severityBreakdown.reduce(
    (count, severity) => count + severity.count,
    0,
  );

  return (
    <DashboardPanel
      className={`alert-summary-panel${compact ? " alert-summary-compact" : ""}`}
      title={compact ? "Cooling alerts" : "Alert status overview"}
      description={
        compact
          ? "The API retrieves all alert-history pages; counts use every returned record."
          : "Status and severity counts use all pages of the returned alert history."
      }
      action={compact && (
        <Link className="panel-link" to="/dashboard/cooling-alerts">
          View all
        </Link>
      )}
    >
      <ResourceState
        status={state}
        error={alerts?.error}
        onRetry={onRetry}
        emptyMessage="Alert summary is unavailable."
      >
        {state === "success" && records && (
          <div className="alert-summary-grid">
            {!compact && (
              <div className="alert-summary-stat alert-stat-total">
                <span>Total alerts</span>
                <strong>{records.length}</strong>
              </div>
            )}
            <div className="alert-summary-stat alert-stat-open">
              <span>Open</span>
              <strong>{openCount}</strong>
            </div>
            <div className="alert-summary-stat alert-stat-critical">
              <span>Critical</span>
              <strong>{criticalCount}</strong>
            </div>
            {!compact && (
              <div className="alert-summary-stat alert-stat-acknowledged">
                <span>Acknowledged</span>
                <strong>{acknowledgedCount}</strong>
              </div>
            )}
            {!compact && (
              <div className="alert-summary-stat alert-stat-resolved">
                <span>Resolved</span>
                <strong>{resolvedCount}</strong>
              </div>
            )}
          </div>
        )}
      </ResourceState>
      {!compact && state === "success" && (
        <div className="alert-intelligence-visuals">
          <AlertStatusDistribution records={records} />
          <section className="alert-severity-summary">
            <div className="alert-visual-heading">
              <div>
                <h3>Severity distribution</h3>
                <p>Breakdown from alert records with a reported severity.</p>
              </div>
              <span>{severityTotal} classified</span>
            </div>
            {severityBreakdown.length ? (
              <div className="alert-severity-list">
                {severityBreakdown.map(({ key, label, count }) => {
                  const severityClass = [
                    "critical",
                    "warning",
                    "info",
                  ].includes(key)
                    ? key
                    : "other";
                  const share = (count / severityTotal) * 100;
                  return (
                    <div className="alert-severity-item" key={key}>
                      <span
                        className={`severity-badge severity-${severityClass}`}
                      >
                        {label}
                      </span>
                      <span
                        className={`alert-severity-meter severity-meter-${severityClass}`}
                        role="img"
                        aria-label={`${count} of ${severityTotal} alerts, ${share.toFixed(1)} percent`}
                      >
                        <span style={{ width: `${share}%` }} />
                      </span>
                      <strong>{count}</strong>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="alert-severity-empty">
                No severity values were returned.
              </p>
            )}
          </section>
        </div>
      )}
    </DashboardPanel>
  );
}
