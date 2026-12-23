import { useState } from "react";
import type { FormEvent } from "react";

import { apiFetch } from "../services/api";
import type { AuthResponse } from "../types";

interface Props {
  onAuth: (response: AuthResponse) => void;
  onClose: () => void;
}

export default function AuthPanel({
  onAuth,
  onClose
}: Props) {
  const [mode, setMode] =
    useState<"login" | "signup">("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch<AuthResponse>(
        `/api/auth/${mode}`,
        {
          method: "POST",
          body: JSON.stringify(
            mode === "signup"
              ? { name, email, password }
              : { email, password }
          )
        }
      );

      onAuth(response);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed"
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-overlay">
      <section
        className="auth-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
      >
        <button
          className="close-button"
          onClick={onClose}
          aria-label="Close authentication"
        >
          ×
        </button>

        <h2 id="auth-title">
          {mode === "login"
            ? "Welcome back"
            : "Join Krikbuzz Live"}
        </h2>

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <label>
              Name
              <input
                required
                minLength={2}
                value={name}
                autoComplete="name"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}

          <label>
            Email
            <input
              type="email"
              required
              value={email}
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label>
            Password
            <input
              type="password"
              required
              value={password}
              minLength={mode === "signup" ? 8 : 1}
              autoComplete={
                mode === "login"
                  ? "current-password"
                  : "new-password"
              }
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}

          <button
            className="primary-button"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : mode === "login"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>

        <button
          className="text-button"
          onClick={() => {
            setMode(
              mode === "login" ? "signup" : "login"
            );
            setError("");
          }}
        >
          {mode === "login"
            ? "New here? Create an account"
            : "Already registered? Sign in"}
        </button>
      </section>
    </div>
  );
}