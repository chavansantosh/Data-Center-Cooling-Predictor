import { Navigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext.jsx";

export default function ProtectedRoute({ children }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="auth-loading" aria-live="polite">
        <span className="loading-indicator" aria-hidden="true" />
        <span>Verifying your session…</span>
      </main>
    );
  }

  return user ? children : <Navigate to="/login" replace />;
}
