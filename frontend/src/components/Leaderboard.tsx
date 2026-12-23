import type { LeaderboardEntry } from "../types";

interface Props {
  entries: LeaderboardEntry[];
  userId?: number;
}

export default function Leaderboard({
  entries,
  userId
}: Props) {
  return (
    <section className="panel leaderboard">
      <div className="section-heading">
        <h2>Leaderboard</h2>
        <span className="live-indicator">Live</span>
      </div>

      {entries.length === 0 && (
        <p className="empty-state">
          Be the first to earn prediction points!
        </p>
      )}

      {entries.map((entry) => (
        <div
          key={entry.userId}
          className={`leaderboard-row ${
            entry.userId === userId ? "current-user" : ""
          }`}
        >
          <span className="rank">#{entry.rank}</span>

          <div className="fan-avatar">
            {entry.name.charAt(0).toUpperCase()}
          </div>

          <div className="fan-details">
            <strong>
              {entry.name}
              {entry.userId === userId && " (You)"}
            </strong>

            <small>
              {entry.correctPredictions} correct predictions
            </small>
          </div>

          <strong className="points">
            {entry.points} pts
          </strong>
        </div>
      ))}
    </section>
  );
}