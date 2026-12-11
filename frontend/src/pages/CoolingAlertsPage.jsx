import { useState } from "react";

import AlertSummaryCards from "../components/dashboard/AlertSummaryCards.jsx";
import AlertsSection from "../components/dashboard/AlertsSection.jsx";
import useDashboardResource, {
  getDashboardErrorMessage,
} from "../hooks/useDashboardResource.js";
import {
  getAlertHistory,
  updateAlertStatus,
} from "../services/dashboardApi.js";

export default function CoolingAlertsPage() {
  const alerts = useDashboardResource(getAlertHistory, {
    responseType: "array",
  });
  const [updatingAlertId, setUpdatingAlertId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  async function handleStatusChange(alertId, status) {
    if (updatingAlertId !== null) {
      return;
    }
    setActionError("");
    setActionSuccess("");
    setUpdatingAlertId(alertId);
    try {
      await updateAlertStatus(alertId, status);
      setActionSuccess(`Alert ${alertId} marked ${status}.`);
      await alerts.reload({ showLoading: false });
    } catch (error) {
      setActionError(getDashboardErrorMessage(error));
    } finally {
      setUpdatingAlertId(null);
    }
  }

  return (
    <div className="dashboard-content detail-page alerts-page">
      <header className="page-heading alerts-command-heading">
        <span className="alerts-command-icon" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none">
            <path
              d="M16 3 26 7v7c0 6.7-4 11.6-10 15-6-3.4-10-8.3-10-15V7l10-4Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M14 11v7.1a3.5 3.5 0 1 0 4 0V11a2 2 0 1 0-4 0Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M16 15v5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <div className="alerts-command-copy">
          <p className="section-eyebrow">THERMAL SIGNAL COMMAND</p>
          <h2>Cooling Alerts</h2>
          <p>Monitor and manage threshold alerts from recorded data.</p>
          <span className="alerts-threshold-note">
            A threshold crossing is not a verified cooling failure.
          </span>
        </div>
      </header>

      <AlertSummaryCards alerts={alerts} onRetry={alerts.retry} />
      <AlertsSection
        alerts={alerts}
        actionError={actionError}
        actionSuccess={actionSuccess}
        onRetry={alerts.retry}
        onStatusChange={handleStatusChange}
        updatingAlertId={updatingAlertId}
      />
    </div>
  );
}
