import SystemStatusSection from "../components/dashboard/SystemStatusSection.jsx";
import useDashboardResource from "../hooks/useDashboardResource.js";
import { getSystemStatus } from "../services/dashboardApi.js";

export default function SystemStatusPage() {
  const systemStatus = useDashboardResource(getSystemStatus);

  return (
    <div className="dashboard-content detail-page system-page">
      <header className="page-heading">
        <div>
          <p className="section-eyebrow">INFRASTRUCTURE HEALTH</p>
          <h2>System Status</h2>
          <p>
            Review backend-reported API, database, ANN model, runtime, and
            artifact availability. Values not supplied by the health endpoint
            are shown as unknown.
          </p>
        </div>
      </header>
      <SystemStatusSection
        systemStatus={systemStatus}
        onRetry={systemStatus.retry}
      />
    </div>
  );
}
