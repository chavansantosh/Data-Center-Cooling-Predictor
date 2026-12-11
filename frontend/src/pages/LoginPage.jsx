import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext.jsx";

function getLoginError(error) {
  if (error.response?.status === 401) {
    return "The username/email or password is incorrect. Check your details and try again.";
  }
  if (error.response?.status === 503) {
    return "The authentication service is currently unavailable. Please try again later.";
  }
  if (!error.response) {
    return "Unable to connect to the server. Check your connection and try again.";
  }
  return "We couldn’t sign you in. Please try again.";
}

export default function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const navigate = useNavigate();
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (isLoading) {
    return (
      <main className="auth-loading" aria-live="polite">
        <span className="loading-indicator" aria-hidden="true" />
        <span>Checking your session…</span>
      </main>
    );
  }
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const identifier = usernameOrEmail.trim();
    if (!identifier || identifier.length > 254) {
      setErrorMessage("Enter a username or email address (up to 254 characters).");
      return;
    }
    if (!password || password.length > 256) {
      setErrorMessage("Enter your password (up to 256 characters).");
      return;
    }

    setIsSubmitting(true);
    try {
      await login(identifier, password);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setErrorMessage(
        error.message.includes("access token")
          ? error.message
          : getLoginError(error),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-showcase" aria-label="Application information">
        <div className="showcase-content">
          <div className="brand-lockup">
            <span className="brand-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none">
                <path
                  d="M16 3.5v25M5.2 9.75l21.6 12.5M5.2 22.25l21.6-12.5M11.5 6.1l4.5 2.6 4.5-2.6M11.5 25.9l4.5-2.6 4.5 2.6M4.6 14.3l4.5 2.6-4.5 2.6M27.4 14.3l-4.5 2.6 4.5 2.6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>
              Data Center Cooling
              <span className="brand-lockup-light"> Intelligence</span>
            </span>
          </div>

          <div className="showcase-copy">
            <p className="showcase-kicker">
              AI-POWERED INLET-TEMPERATURE FORECASTING
            </p>
            <h1>See what’s ahead in your cooling environment.</h1>
            <p>
              Explore 30- and 60-minute forecasts grounded in historical sensor
              data, alongside clear infrastructure insights.
            </p>
          </div>

          <div className="showcase-footer">
            <span>HISTORICAL SIGNALS</span>
            <span className="footer-divider">•</span>
            <span>SECURE OPERATIONS</span>
          </div>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="mobile-brand">
            <span className="brand-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none">
                <path
                  d="M16 3.5v25M5.2 9.75l21.6 12.5M5.2 22.25l21.6-12.5M11.5 6.1l4.5 2.6 4.5-2.6M11.5 25.9l4.5-2.6 4.5 2.6M4.6 14.3l4.5 2.6-4.5 2.6M27.4 14.3l-4.5 2.6 4.5 2.6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>
              <strong>Data Center Cooling</strong>
              <small>INTELLIGENCE</small>
            </span>
          </div>
          <p className="form-eyebrow">WELCOME BACK</p>
          <h2>Sign in to your account</h2>
          <p className="form-description">
            Sign in to review your saved forecasts and infrastructure insights.
          </p>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <label htmlFor="username">Username or email</label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="Enter your username or email"
              maxLength={254}
              value={usernameOrEmail}
              onChange={(event) => setUsernameOrEmail(event.target.value)}
              disabled={isSubmitting}
              required
            />

            <div className="password-label-row">
              <label htmlFor="password">Password</label>
            </div>
            <div className="password-field">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                maxLength={256}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                required
              />
              <button
                className="password-toggle"
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
                    <path d="M9.9 5.2A10.7 10.7 0 0112 5c5.5 0 9 7 9 7a15.7 15.7 0 01-3 3.7M6.2 6.2C3.9 7.8 3 12 3 12s3.5 7 9 7a9.9 9.9 0 004.1-.9" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            {errorMessage && (
              <p className="login-error" role="alert">
                <span aria-hidden="true">!</span>
                {errorMessage}
              </p>
            )}

            <button
              className="submit-button"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <span className="button-spinner" aria-hidden="true" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <span aria-hidden="true">→</span>
                </>
              )}
            </button>
          </form>

          <p className="login-security-note">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 1.5l5 2v3.7c0 3.3-2.1 5.7-5 7.3-2.9-1.6-5-4-5-7.3V3.5l5-2z"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <path
                d="M5.8 7.8l1.5 1.5 3-3"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Your session is protected and stored securely for this browser session.
          </p>
        </div>
        <footer className="login-footer">
          <span>SECURE ACCESS</span>
          <span className="footer-divider">•</span>
          <span>AI-POWERED INFRASTRUCTURE INTELLIGENCE</span>
        </footer>
      </section>
    </main>
  );
}
