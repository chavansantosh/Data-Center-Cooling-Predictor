import axios from "axios";

import { clearAccessToken, getAccessToken } from "./authToken.js";

const baseURL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export const apiClient = axios.create({
  baseURL,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearAccessToken();
      const requestPath = error.config?.url?.split("?")[0] ?? "";
      const isLoginRequest = requestPath.endsWith("/auth/login");
      if (
        typeof window !== "undefined" &&
        !isLoginRequest &&
        window.location.pathname !== "/login"
      ) {
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  },
);
