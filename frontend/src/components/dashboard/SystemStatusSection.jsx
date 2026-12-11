import DashboardPanel from "./DashboardPanel.jsx";
import ResourceState from "./ResourceState.jsx";

const MODEL_ARTIFACTS = [
  {
    label: "ANN model artifact",
    key: "aggregate_ann_model.keras",
  },
  {
    label: "Input scaler",
    key: "aggregate_X_scaler.pkl",
  },
  {
    label: "Output scaler",
    key: "aggregate_y_scaler.pkl",
  },
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function getOverallState(value) {
  if (typeof value !== "string") {
    return {
      label: "Unknown",
      tone: "unknown",
      explanation: "The status API did not report an overall readiness value.",
    };
  }

  switch (value.trim().toLowerCase()) {
    case "ready":
    case "operational":
      return {
        label: "Operational",
        tone: "good",
        explanation: "The backend reports that required readiness checks passed.",
      };
    case "degraded":
      return {
        label: "Degraded",
        tone: "warning",
        explanation:
          "The backend reports degraded readiness. Review the service and artifact checks below.",
      };
    case "unavailable":
      return {
        label: "Unavailable",
        tone: "bad",
        explanation: "The backend explicitly reports the system as unavailable.",
      };
    default:
      return {
        label: "Unknown",
        tone: "unknown",
        explanation:
          "The status API returned an unrecognized readiness value.",
      };
  }
}

function getAvailabilityState(value) {
  if (typeof value !== "string") {
    return {
      label: "Unknown",
      tone: "unknown",
      detail: "Not reported by the status API.",
    };
  }

  switch (value.trim().toLowerCase()) {
    case "available":
      return {
        label: "Available",
        tone: "good",
        detail: "Reported available by the backend.",
      };
    case "unavailable":
      return {
        label: "Unavailable",
        tone: "bad",
        detail: "Reported unavailable by the backend.",
      };
    default:
      return {
        label: "Unknown",
        tone: "unknown",
        detail: "The backend did not report a recognized availability state.",
      };
  }
}

function getBooleanState(value, trueLabel, falseLabel, falseTone = "bad") {
  if (typeof value !== "boolean") {
    return {
      label: "Unknown",
      tone: "unknown",
      detail: "Not reported by the status API.",
    };
  }
  return value
    ? {
        label: trueLabel,
        tone: "good",
        detail: "Reported by the backend.",
      }
    : {
        label: falseLabel,
        tone: falseTone,
        detail: "Reported by the backend.",
      };
}

function StatusIndicator({ label, value, tone, detail }) {
  return (
    <article className={`system-status-card status-card-${tone}`}>
      <div className="system-status-card-heading">
        <span className={`system-status-dot tone-${tone}`} aria-hidden="true" />
        <span>{label}</span>
      </div>
      <strong className={`system-status-value tone-text-${tone}`}>
        {value}
      </strong>
      {detail && <small>{detail}</small>}
    </article>
  );
}

function getDiagnostics(data) {
  const diagnostics = [];

  if (data.status === "degraded") {
    diagnostics.push({
      tone: "warning",
      message: "The backend reports degraded overall readiness.",
    });
  } else if (data.status === "unavailable") {
    diagnostics.push({
      tone: "bad",
      message: "The backend reports the system as unavailable.",
    });
  }

  if (data.database === "unavailable") {
    diagnostics.push({
      tone: "bad",
      message: "The database check is reported as unavailable.",
    });
  }
  if (data.model === "unavailable") {
    diagnostics.push({
      tone: "bad",
      message: "The ANN model is reported as unavailable.",
    });
  }
  if (data.tensorflow_installed === false) {
    diagnostics.push({
      tone: "warning",
      message: "TensorFlow is reported as not installed.",
    });
  }
  if (data.evaluation_report_available === false) {
    diagnostics.push({
      tone: "warning",
      message: "The evaluation report is reported as unavailable.",
    });
  }

  if (isRecord(data.model_artifacts)) {
    Object.entries(data.model_artifacts).forEach(([name, available]) => {
      if (available === false) {
        diagnostics.push({
          tone: "warning",
          message: `Model artifact "${name}" is reported as unavailable.`,
        });
      }
    });
  }

  return diagnostics;
}

function getArtifactAvailability(artifacts, artifactName) {
  if (!isRecord(artifacts) || typeof artifacts[artifactName] !== "boolean") {
    return {
      label: "Unknown",
      tone: "unknown",
      detail: "Availability was not reported by the backend.",
    };
  }
  return getBooleanState(
    artifacts[artifactName],
    "Available",
    "Unavailable",
  );
}

export default function SystemStatusSection({ onRetry, systemStatus }) {
  const data = systemStatus?.data;
  const hasData = isRecord(data);
  const resourceStatus =
    systemStatus?.status === "loading" || systemStatus?.status === "error"
      ? systemStatus.status
      : systemStatus?.status === "success" && hasData
        ? "success"
        : "empty";
  const overall = getOverallState(data?.status);
  const database = getAvailabilityState(data?.database);
  const model = getAvailabilityState(data?.model);
  const tensorflow = getBooleanState(
    data?.tensorflow_installed,
    "Installed",
    "Not installed",
    "warning",
  );
  const evaluationReport = getBooleanState(
    data?.evaluation_report_available,
    "Available",
    "Unavailable",
    "warning",
  );
  const diagnostics = hasData ? getDiagnostics(data) : [];
  const artifacts = isRecord(data?.model_artifacts)
    ? data.model_artifacts
    : null;

  return (
    <div className="system-status-sections">
      <DashboardPanel
        className="system-readiness-panel"
        title="Overall system readiness"
        description="Readiness reflects the status reported by the backend health endpoint."
      >
        <ResourceState
          status={resourceStatus}
          error={systemStatus?.error}
          onRetry={onRetry}
          emptyMessage="System readiness data is unavailable."
        >
          {resourceStatus === "success" && (
            <div className={`system-readiness-content readiness-${overall.tone}`}>
              <div className="system-readiness-main">
                <span
                  className={`system-readiness-indicator tone-${overall.tone}`}
                  aria-hidden="true"
                />
                <div>
                  <span className="system-readiness-label">
                    Platform readiness
                  </span>
                  <strong className={`tone-text-${overall.tone}`}>
                    {overall.label}
                  </strong>
                  <p>{overall.explanation}</p>
                </div>
              </div>
              <div className="system-readiness-meta">
                <span>Reported backend state</span>
                <strong>
                  {typeof data.status === "string" && data.status.trim()
                    ? data.status
                    : "Unknown"}
                </strong>
                <span>API response</span>
                <strong className="tone-text-good">Reachable</strong>
              </div>
            </div>
          )}
        </ResourceState>
      </DashboardPanel>

      {resourceStatus === "success" && (
        <>
          <DashboardPanel
            className="system-service-panel"
            title="Service health"
            description="Individual checks included in the current system-status response."
          >
            <div className="system-service-grid">
              <StatusIndicator
                label="FastAPI backend / API"
                value="Reachable"
                tone="good"
                detail="The authenticated status request succeeded."
              />
              <StatusIndicator
                label="Database connection"
                value={database.label}
                tone={database.tone}
                detail={database.detail}
              />
              <StatusIndicator
                label="ANN model"
                value={model.label}
                tone={model.tone}
                detail={model.detail}
              />
            </div>
          </DashboardPanel>

          <DashboardPanel
            className="system-runtime-panel"
            title="ML model and runtime"
            description="Runtime and artifact availability reported by the backend."
          >
            <div className="system-runtime-grid">
              <StatusIndicator
                label="TensorFlow runtime"
                value={tensorflow.label}
                tone={tensorflow.tone}
                detail="Package installation status only."
              />
              <StatusIndicator
                label="Evaluation report"
                value={evaluationReport.label}
                tone={evaluationReport.tone}
                detail={evaluationReport.detail}
              />
            </div>
            <div className="system-artifact-grid">
              {MODEL_ARTIFACTS.map((artifact) => {
                const state = getArtifactAvailability(
                  artifacts,
                  artifact.key,
                );
                return (
                  <StatusIndicator
                    key={artifact.key}
                    label={artifact.label}
                    value={state.label}
                    tone={state.tone}
                    detail={`${artifact.key} · ${state.detail}`}
                  />
                );
              })}
            </div>
          </DashboardPanel>

          <DashboardPanel
            className="system-diagnostics-panel"
            title="Diagnostics"
            description="Warnings are based only on unavailable states reported by the backend."
          >
            {diagnostics.length ? (
              <ul className="system-diagnostic-list">
                {diagnostics.map((diagnostic, index) => (
                  <li
                    className={`diagnostic-${diagnostic.tone}`}
                    key={`${diagnostic.message}-${index}`}
                  >
                    <span aria-hidden="true" />
                    {diagnostic.message}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="system-diagnostics-summary" role="status">
                <span
                  className="system-diagnostics-summary-indicator"
                  aria-hidden="true"
                />
                <div>
                  <span className="system-diagnostics-summary-label">
                    CURRENT CHECK SUMMARY
                  </span>
                  <p className="system-diagnostics-empty">
                    No unavailable health states were reported by this check.
                  </p>
                </div>
              </div>
            )}
            <section
              className="system-diagnostic-limitations"
              aria-labelledby="system-diagnostic-limitations-title"
            >
              <div className="system-diagnostic-limitations-heading">
                <h3 id="system-diagnostic-limitations-title">
                  Information not provided by the endpoint
                </h3>
                <span>HEALTH CHECK SCOPE</span>
              </div>
              <ul>
                <li>
                  Free-text diagnostic details are not provided by the endpoint.
                </li>
                <li>
                  A separate prediction-service health state is not provided.
                </li>
                <li>TensorFlow version information is not provided.</li>
                <li>A status-check timestamp is not provided.</li>
              </ul>
            </section>
          </DashboardPanel>
        </>
      )}
    </div>
  );
}
