import { apiClient } from "./apiClient.js";

const HISTORY_PAGE_SIZE = 1000;

async function getAllRecords(path) {
  const records = [];
  let offset = 0;

  while (true) {
    const response = await apiClient.get(path, {
      params: { limit: HISTORY_PAGE_SIZE, offset },
    });
    if (!Array.isArray(response.data)) {
      return response.data;
    }

    records.push(...response.data);
    if (response.data.length < HISTORY_PAGE_SIZE) {
      return records;
    }
    offset += response.data.length;
  }
}

export async function getModelMetrics() {
  const response = await apiClient.get("/api/v1/dashboard/model-metrics");
  return response.data;
}

export async function getLatestPrediction() {
  const response = await apiClient.get("/api/v1/predictions/latest");
  return response.data;
}

export async function getPredictionHistory() {
  return getAllRecords("/api/v1/predictions/history");
}

export async function getAlertHistory() {
  return getAllRecords("/api/v1/alerts/history");
}

export async function updateAlertStatus(alertId, status) {
  const response = await apiClient.patch(
    `/api/v1/alerts/${alertId}/status`,
    { status },
  );
  return response.data;
}

export async function getSystemStatus() {
  const response = await apiClient.get("/api/v1/system/status");
  return response.data;
}

export async function createHistoricalForecast() {
  const response = await apiClient.post(
    "/api/v1/predictions/forecast/historical",
  );
  return response.data;
}
