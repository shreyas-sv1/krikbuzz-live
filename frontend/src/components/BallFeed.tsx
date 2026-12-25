import type { Ball, Match } from "../types";

interface Props {
  balls: Ball[];
  match: Match;
}

function getBallLabel(ball: Ball) {
  if (ball.isWicket) return "W";
  if (ball.extrasType === "wide") return "WD";
  if (ball.extrasType === "no-ball") return "NB";

  return String(ball.batterRuns);
}

function getCommentary(ball: Ball) {
  if (ball.commentary) {
    return ball.commentary;
  }

  if (ball.isWicket) {
    return `Wicket! ${ball.batter} is dismissed.`;
  }

  if (!ball.isLegal) {
    return `${ball.bowler} delivers an illegal ball.`;
  }

  if (ball.batterRuns === 0) {
    return `Dot ball to ${ball.batter}.`;
  }

  return (
    `${ball.batter} scores ${ball.batterRuns} ` +
    `${ball.batterRuns === 1 ? "run" : "runs"}.`
  );
}

export default function BallFeed({
  balls,
  match
}: Props) {
  const recent = balls
    .filter(
      ball =>
        ball.cycle === match.cycle &&
        ball.innings === match.innings
    )
    .slice(-30)
    .reverse();

  return (
    <section className="panel commentary-panel">
      <div className="section-heading">
        <h2>Ball-by-ball</h2>

        <span className="live-indicator">
          Live commentary
        </span>
      </div>

      {recent.length === 0 && (
        <p className="empty-state">
          Waiting for the first delivery...
        </p>
      )}

      <div className="commentary-list" role="log">
        {recent.map((ball) => (
          <article
            className="commentary-item"
            key={ball.seq}
          >
            <div
              className={`outcome-badge ${
                ball.isWicket
                  ? "wicket"
                  : ball.batterRuns >= 4
                    ? "boundary"
                    : ball.extras
                      ? "extra"
                      : ""
              }`}
            >
              {getBallLabel(ball)}
            </div>

            <div className="commentary-content">
              <div className="commentary-meta">
                <strong>
                  {ball.score.overs} overs
                </strong>

                <span>
                  {ball.bowler} to {ball.batter}
                </span>
              </div>

              <p>{getCommentary(ball)}</p>

              <small>
                Score: {ball.score.runs}/
                {ball.score.wickets}

                {ball.commentarySource === "ai"
                  ? " · ✦ AI commentary"
                  : " · Instant commentary"}
              </small>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}