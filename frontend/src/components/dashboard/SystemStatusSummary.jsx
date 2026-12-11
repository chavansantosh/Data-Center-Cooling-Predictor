import { Link } from "react-router-dom";

import DashboardPanel from "./DashboardPanel.jsx";
import ResourceState from "./ResourceState.jsx";

function displayStatus(value) {
  return typeof value === "string" && value.trim() ? value : "Unavailable";
}

function statusTone(value, goodValue) {
  const normalizedValue =
    typeof value === "string" ? value.trim().toLowerCase() : "";
  if (
    normalizedValue === goodValue ||
    (goodValue === "ready" && normalizedValue === "operational")
  ) {
    return "good";
  }
  return normalizedValue === "unavailable" ? "bad" : "warning";
}

export default function SystemStatusSummary({ systemStatus, onRetry }) {
  const resourceStatus =
    systemStatus?.status === "loading" || systemStatus?.status === "error"
      ? systemStatus?.status
      : systemStatus?.status === "success" &&
          systemStatus?.data !== null &&
          typeof systemStatus?.data === "object" &&
          !Array.isArray(systemStatus?.data)
        ? "success"
        : "empty";
  const data = systemStatus?.data;

  return (
    <DashboardPanel
      className="system-summary-panel"
      title="System health"
      description="Current status reported by the backend."
      action={
        <Link className="panel-link" to="/dashboard/system-status">
          Details
        </Link>
      }
    >
      <ResourceState
        status={resourceStatus}
        error={systemStatus?.error}
        onRetry={onRetry}
        emptyMessage="System health is unavailable."
      >
        {resourceStatus === "success" && (
          <div className="system-summary-grid">
            <div className="system-summary-row">
              <span>Backend API</span>
              <strong className="tone-text-good">Reachable</strong>
            </div>
            <div className="system-summary-row">
              <span>Platform readiness</span>
              <strong className={`tone-text-${statusTone(data.status, "ready")}`}>
                {displayStatus(data.status)}
              </strong>
            </div>
            <div className="system-summary-row">
              <span>Database</span>
              <strong
                className={`tone-text-${statusTone(data.database, "available")}`}
              >
                {displayStatus(data.database)}
              </strong>
            </div>
            <div className="system-summary-row">
              <span>ANN model</span>
              <strong className={`tone-text-${statusTone(data.model, "available")}`}>
                {displayStatus(data.model)}
              </strong>
            </div>
          </div>
        )}
      </ResourceState>
    </DashboardPanel>
  );
}
