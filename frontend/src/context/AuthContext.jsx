import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { apiClient } from "../services/apiClient.js";
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "../services/authToken.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!getAccessToken()) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await apiClient.get("/api/v1/auth/me");
        if (active) {
          setUser(response.data);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (usernameOrEmail, password) => {
    const response = await apiClient.post("/api/v1/auth/login", {
      username_or_email: usernameOrEmail,
      password,
    });
    const token = response.data?.access_token;
    if (!token) {
      throw new Error("The authentication service did not return an access token.");
    }

    setAccessToken(token);
    try {
      const userResponse = await apiClient.get("/api/v1/auth/me");
      setUser(userResponse.data);
      return userResponse.data;
    } catch (error) {
      clearAccessToken();
      setUser(null);
      throw error;
    }
  }, []);

  const logout = useCallback(() => {
    clearAccessToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}
