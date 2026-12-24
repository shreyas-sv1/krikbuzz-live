import { useState } from "react";

import AuthPanel from "./components/AuthPanel";
import Scoreboard from "./components/Scoreboard";
import BallFeed from "./components/BallFeed";
import PredictionPanel from "./components/PredictionPanel";
import Leaderboard from "./components/Leaderboard";
import ChatPanel from "./components/ChatPanel";
import AskPanel from "./components/AskPanel";
import SummaryPanel from "./components/SummaryPanel";
import NotificationButton from "./components/NotificationButton";

import { apiFetch } from "./services/api";
import { useLiveMatch } from "./hooks/useLiveMatch";
import type { AuthResponse } from "./types";

import "./App.css";

function loadSession(): AuthResponse | null {
  try {
    const stored = sessionStorage.getItem(
      "krikbuzz-session"
    );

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
    summaries,
    summaryLoading,
    summaryError,
    connection,
    error,
    lastUpdated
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

  // Ask the Match API
  async function handleAsk(
    question: string
  ): Promise<string> {
    const result = await apiFetch<{ answer: string }>(
      "/api/matches/demo/ask",
      {
        method: "POST",
        body: JSON.stringify({ question })
      }
    );

    return result.answer;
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

        {/* Offline Scorecard Banner */}
        {match && connection !== "live" && (
          <div className="offline-banner" role="status">
            <strong>
              {connection === "offline"
                ? "You are offline"
                : "Connecting to live scores..."}
            </strong>

            <p>
              Showing the last saved scorecard.

              {lastUpdated && (
                <>
                  {" "}Last updated:{" "}
                  {new Date(lastUpdated).toLocaleString()}
                </>
              )}
            </p>

            <p>
              Live chat, predictions and AI require
              an internet connection.
            </p>
          </div>
        )}

        {!match ? (
          <div className="panel loading-state">
            {connection === "offline"
              ? "No saved scorecard available. Connect to the internet to load the match."
              : "Loading live match..."}
          </div>
        ) : (
          <div className="dashboard">

            {/* Live Scoreboard and Notifications */}
            <div className="score-area">
              <Scoreboard
                match={match}
                balls={balls}
                connection={connection}
              />

              <NotificationButton
                matchId={match.id}
                token={session?.token ?? null}
                onRequireAuth={() => setShowAuth(true)}
              />
            </div>

            {/* Ball Feed and Ask the Match */}
            <div className="feed-area">
              <BallFeed
                match={match}
                balls={balls}
              />

              <AskPanel onAsk={handleAsk} />
            </div>

            {/* Predictions */}
            <div className="prediction-area">
              <PredictionPanel
                match={match}
                balls={balls}
                token={session?.token ?? null}
                onRequireAuth={() => setShowAuth(true)}
              />
            </div>

            {/* Leaderboard and AI Innings Summary */}
            <div className="leaderboard-area">
              <Leaderboard
                entries={leaderboard}
                userId={session?.user.id}
              />

              <SummaryPanel
                summaries={summaries}
                loading={summaryLoading}
                error={summaryError}
              />
            </div>

            {/* Fan Chat */}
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