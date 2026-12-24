import type { Match, Ball } from "../types";

interface ScoreSnapshot {
  match: Match;
  balls: Ball[];
  savedAt: number;
}

export function saveScoreSnapshot(
  match: Match,
  balls: Ball[]
) {
  try {
    const snapshot: ScoreSnapshot = {
      match,
      balls: balls.slice(-60),
      savedAt: Date.now()
    };

    localStorage.setItem(
      `krikbuzz-score-${match.id}`,
      JSON.stringify(snapshot)
    );
  } catch (error) {
    console.warn("Unable to cache scorecard:", error);
  }
}

export function loadScoreSnapshot(
  matchId: string
): ScoreSnapshot | null {
  try {
    const stored = localStorage.getItem(
      `krikbuzz-score-${matchId}`
    );

    if (!stored) return null;

    const snapshot = JSON.parse(stored) as ScoreSnapshot;

    if (
      snapshot.match?.id !== matchId ||
      !Array.isArray(snapshot.balls) ||
      !Number.isFinite(snapshot.savedAt)
    ) {
      return null;
    }

    return snapshot;
  } catch {
    return null;
  }
}