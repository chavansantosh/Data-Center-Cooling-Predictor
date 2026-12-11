import { useCallback, useState } from "react";

import { createHistoricalForecast } from "../services/dashboardApi.js";
import { getDashboardErrorMessage } from "./useDashboardResource.js";

const INITIAL_FORECAST = { status: "idle", data: null, error: null };

export default function useHistoricalForecast(refreshResources) {
  const [forecast, setForecast] = useState(INITIAL_FORECAST);

  const generate = useCallback(async () => {
    setForecast({ status: "loading", data: null, error: null });
    try {
      const prediction = await createHistoricalForecast();
      if (
        prediction == null ||
        typeof prediction !== "object" ||
        Array.isArray(prediction)
      ) {
        setForecast({
          status: "error",
          data: null,
          error: "The backend returned no forecast data. Try again.",
        });
        return;
      }
      setForecast({ status: "success", data: prediction, error: null });
      await refreshResources();
    } catch (error) {
      setForecast({
        status: "error",
        data: null,
        error: getDashboardErrorMessage(error),
      });
    }
  }, [refreshResources]);

  return { forecast, generate };
}
