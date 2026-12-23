import { useState } from "react";

import AuthPanel from "./components/AuthPanel";
import Scoreboard from "./components/Scoreboard";
import BallFeed from "./components/BallFeed";
import PredictionPanel from "./components/PredictionPanel";
import Leaderboard from "./components/Leaderboard";
import ChatPanel from "./components/ChatPanel";

import { useLiveMatch } from "./hooks/useLiveMatch";
import type { AuthResponse } from "./types";

import "./App.css";

function loadSession(): AuthResponse | null {
  try {
    const stored = sessionStorage.getItem("krikbuzz-session");

    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

function App() {
  const [session, setSession] =
    useState<AuthResponse | null>(loadSession);

  const [showAuth, setShowAuth] = useState(false);

  const {
    match,
    balls,
    messages,
    leaderboard,
    connection,
    error
  } = useLiveMatch("demo");

  function handleAuth(response: AuthResponse) {
    setSession(response);

    sessionStorage.setItem(
      "krikbuzz-session",
      JSON.stringify(response)
    );

    setShowAuth(false);
  }

  function logout() {
    sessionStorage.removeItem("krikbuzz-session");
    setSession(null);
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">

          <div className="brand">
            <span className="brand-mark">K</span>
            <div>
              <strong>Krikbuzz</strong>
              <span className="brand-live">LIVE</span>
            </div>
          </div>

          <div className="header-actions">
            {session ? (
              <>
                <span className="user-name">
                  {session.user.name}
                </span>

                <button
                  className="secondary-button"
                  onClick={logout}
                >
                  Sign out
                </button>
              </>
            ) : (
              <button
                className="primary-button"
                onClick={() => setShowAuth(true)}
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="main-container">
        <div className="page-heading">
          <div>
            <p className="eyebrow">MATCH CENTRE</p>
            <h1>Live cricket</h1>
          </div>

          <span
            className={`connection-status ${connection}`}
            role="status"
          >
            {connection === "live"
              ? "● Connected"
              : connection}
          </span>
        </div>

        {error && (
          <div className="error-banner" role="alert">
            {error} — retrying automatically.
          </div>
        )}

        {!match ? (
          <div className="panel loading-state">
            Loading live match...
          </div>
        ) : (
          <div className="dashboard">

            <div className="score-area">
              <Scoreboard
                match={match}
                balls={balls}
                connection={connection}
              />
            </div>

            <div className="feed-area">
              <BallFeed
                match={match}
                balls={balls}
              />
            </div>

            <div className="prediction-area">
              <PredictionPanel
                match={match}
                balls={balls}
                token={session?.token ?? null}
                onRequireAuth={() => setShowAuth(true)}
              />
            </div>

            <div className="leaderboard-area">
              <Leaderboard
                entries={leaderboard}
                userId={session?.user.id}
              />
            </div>

            <div className="chat-area">
              <ChatPanel
                matchId={match.id}
                messages={messages}
                token={session?.token ?? null}
                onRequireAuth={() => setShowAuth(true)}
              />
            </div>

          </div>
        )}
      </main>

      {showAuth && (
        <AuthPanel
          onAuth={handleAuth}
          onClose={() => setShowAuth(false)}
        />
      )}
    </div>
  );
}

export default App;