import { useCallback, useEffect, useRef, useState } from "react";

const INITIAL_RESOURCE = { status: "loading", data: null, error: null };

export function getDashboardErrorMessage(error) {
  const detail = error.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (!error.response) {
    return "Could not connect to the backend. Check that the API server is running.";
  }
  return "The backend could not complete this request. Try again.";
}

export default function useDashboardResource(
  request,
  { notFoundIsEmpty = false, responseType = "object" } = {},
) {
  const [resource, setResource] = useState(INITIAL_RESOURCE);
  const requestStarted = useRef(false);

  const reload = useCallback(
    async ({ showLoading = true } = {}) => {
      if (showLoading) {
        setResource({ status: "loading", data: null, error: null });
      }

      try {
        const data = await request();
        if (data == null) {
          setResource({
            status: "error",
            data: null,
            error: "The backend returned no data for this request.",
          });
          return;
        }

        const validShape =
          responseType === "array"
            ? Array.isArray(data)
            : typeof data === "object" && !Array.isArray(data);
        if (!validShape) {
          setResource({
            status: "error",
            data: null,
            error: "The backend returned data in an unexpected format.",
          });
          return;
        }

        const isEmpty = Array.isArray(data) && data.length === 0;
        setResource({
          status: isEmpty ? "empty" : "success",
          data,
          error: null,
        });
      } catch (error) {
        if (notFoundIsEmpty && error.response?.status === 404) {
          setResource({ status: "empty", data: null, error: null });
          return;
        }
        setResource({
          status: "error",
          data: null,
          error: getDashboardErrorMessage(error),
        });
      }
    },
    [notFoundIsEmpty, request, responseType],
  );

  useEffect(() => {
    if (requestStarted.current) {
      return;
    }
    requestStarted.current = true;
    void reload();
  }, [reload]);

  return {
    ...resource,
    reload,
    retry: reload,
  };
}
