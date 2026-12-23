import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";

import type {
  Match,
  Ball,
  Prediction,
  PredictionBucket,
  PredictionWindow
} from "../types";

interface Props {
  match: Match;
  balls: Ball[];
  token: string | null;
  onRequireAuth: () => void;
}

function getWindow(
  match: Match,
  balls: Ball[]
): PredictionWindow {
  if (match.status === "completed") {
    return { cycle: match.cycle + 1, innings: 1, over: 1 };
  }

  if (match.status === "innings_break") {
    return { cycle: match.cycle, innings: 2, over: 1 };
  }

  const over = Math.floor(match.score.legalBalls / 6) + 1;

  const started = balls.some((ball) =>
    ball.cycle === match.cycle &&
    ball.innings === match.innings &&
    ball.over === over
  );

  const nextOver = started ? over + 1 : over;

  if (nextOver > 20) {
    return {
      cycle: match.innings === 2
        ? match.cycle + 1
        : match.cycle,
      innings: match.innings === 1 ? 2 : 1,
      over: 1
    };
  }

  return {
    cycle: match.cycle,
    innings: match.innings,
    over: nextOver
  };
}

export default function PredictionPanel({
  match,
  balls,
  token,
  onRequireAuth
}: Props) {
  const [bucket, setBucket] =
    useState<PredictionBucket>("6-10");

  const [history, setHistory] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const window = getWindow(match, balls);

  const windowKey =
    `${window.cycle}-${window.innings}-${window.over}`;

  useEffect(() => {
    if (!token) return;

    let active = true;

    apiFetch<{ predictions: Prediction[] }>(
      `/api/matches/${match.id}/predictions`,
      {},
      token
    ).then((data) => {
      if (active) setHistory(data.predictions);
    }).catch(console.error);

    return () => {
      active = false;
    };
  }, [match.id, token, windowKey]);

  const existing = token && history.find((item) =>
    item.cycle === window.cycle &&
    item.innings === window.innings &&
    item.over_number === window.over
  );

  async function submit() {
    if (!token) {
      onRequireAuth();
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const result = await apiFetch<{
        prediction: Prediction
      }>(
        `/api/matches/${match.id}/predictions`,
        {
          method: "POST",
          body: JSON.stringify({
            innings: window.innings,
            over: window.over,
            bucket
          })
        },
        token
      );

      setHistory((previous) =>
        [result.prediction, ...previous]
      );

      setMessage("Prediction submitted successfully!");

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Prediction failed"
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel prediction-panel">
      <div className="section-heading">
        <h2>Predict the runs</h2>
        <span className="open-badge">OPEN</span>
      </div>

      <p>
        Game {window.cycle} · Innings {window.innings}
        {" "}· Over {window.over}
      </p>

      <div className="prediction-options">
        {(["0-5", "6-10", "11+"] as const).map((option) => (
          <button
            key={option}
            className={`prediction-option ${
              bucket === option ? "selected" : ""
            }`}
            aria-pressed={bucket === option}
            onClick={() => setBucket(option)}
            disabled={Boolean(existing)}
          >
            <strong>{option}</strong>
            <span>Runs</span>
          </button>
        ))}
      </div>

      <button
        className="primary-button"
        onClick={submit}
        disabled={loading || Boolean(existing)}
      >
        {existing
          ? `Predicted ${existing.bucket} runs`
          : loading
            ? "Submitting..."
            : token
              ? "Submit prediction"
              : "Sign in to predict"}
      </button>

      {message && <p role="status">{message}</p>}

      <small>
        Correct bucket: 10 points · Adjacent bucket: 3 points
      </small>

      {token && history.length > 0 && (
        <div className="prediction-history">
          <h3>Your recent predictions</h3>

          {history.slice(0, 3).map((item) => (
            <div className="history-row" key={item.id}>
              <span>
                Over {item.over_number} · {item.bucket}
              </span>

              <strong>
                {item.status === "settled"
                  ? `${item.points} pts`
                  : item.status}
              </strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}