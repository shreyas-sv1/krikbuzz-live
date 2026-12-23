import type { Ball, Match } from "../types";

interface Props {
  match: Match;
  balls: Ball[];
  connection: string;
}

function ballLabel(ball: Ball) {
  if (ball.isWicket) return "W";
  if (ball.extrasType === "wide") return "WD";
  if (ball.extrasType === "no-ball") return "NB";

  return String(ball.batterRuns);
}

export default function Scoreboard({
  match,
  balls,
  connection
}: Props) {
  const battingTeam = match.innings === 1
    ? match.teamOne
    : match.teamTwo;

  const latest = balls.at(-1);

  const overBalls = balls.filter((ball) =>
    ball.cycle === match.cycle &&
    ball.innings === match.innings &&
    ball.over === latest?.over
  );

  return (
    <section className="scoreboard">
      <div className="scoreboard-header">
        <span>DEMO T20 · GAME {match.cycle}</span>

        <span className={`live-badge ${connection}`}>
          {connection === "live" ? "● LIVE" : connection}
        </span>
      </div>

      <div className="match-teams">
        <div className="team">
          <span className="team-logo bengaluru">BS</span>
          <span>{match.teamOne}</span>
        </div>

        <span className="versus">VS</span>

        <div className="team">
          <span className="team-logo mumbai">MT</span>
          <span>{match.teamTwo}</span>
        </div>
      </div>

      <div className="score-main">
        <div>
          <p className="batting-team">{battingTeam}</p>

          <h1>
            {match.score.runs}/{match.score.wickets}
          </h1>

          <p>{match.score.overs} / 20 overs</p>
        </div>

        <div className="score-stat">
          <span>Run rate</span>
          <strong>{match.score.runRate.toFixed(2)}</strong>
        </div>
      </div>

      {match.target !== null && (
        <p className="target-info">
          Target: {match.target} · Need{" "}
          {Math.max(0, match.target - match.score.runs)}
          {" "}runs from{" "}
          {Math.max(0, 120 - match.score.legalBalls)}
          {" "}balls
        </p>
      )}

      {match.status === "innings_break" && (
        <p className="target-info">
          First innings completed
        </p>
      )}

      {match.status === "completed" && (
        <p className="target-info">
          Match completed · New game starting soon
        </p>
      )}

      <div className="current-over">
        <span>Recent over</span>

        <div className="ball-list">
          {overBalls.map((ball) => (
            <span
              key={ball.seq}
              className={`ball-chip ${
                ball.isWicket ? "wicket" :
                ball.batterRuns >= 4 ? "boundary" :
                ball.extras ? "extra" : ""
              }`}
            >
              {ballLabel(ball)}
            </span>
          ))}

          {overBalls.length === 0 && (
            <span>Waiting for delivery...</span>
          )}
        </div>
      </div>
    </section>
  );
}