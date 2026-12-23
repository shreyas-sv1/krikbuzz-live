import { pool } from "../config/db";
import { askAI } from "./aiService";

export async function askMatch(
  matchId: string,
  question: string
): Promise<string> {

  // AI understands the question, not the statistics.

  const intent = await askAI(
    `You classify cricket match questions.

Return exactly one of these labels:

SCORE
TOP_SCORER
RUN_RATE
WICKETS
OVERS
TARGET
BOUNDARIES
UNSUPPORTED

Rules:
- Questions refer to the current match cycle.
- Do not answer the question.
- Do not invent information.
- Return UNSUPPORTED for unrelated questions,
  predictions, historical matches, specific
  player queries or unavailable statistics.
- Return only the classification label.`,
    question
  );

  const matchResult = await pool.query(
    `SELECT * FROM matches WHERE id = $1`,
    [matchId]
  );

  if (!matchResult.rowCount) {
    return "Match not found.";
  }

  const match = matchResult.rows[0];

  switch (intent.trim().toUpperCase()) {

    case "SCORE": {
      const team = match.current_innings === 1
        ? match.team_one
        : match.team_two;

      return `${team} are ${match.runs}/${match.wickets}.`;
    }

    case "RUN_RATE": {
      const runRate = match.legal_balls > 0
        ? (match.runs * 6 / match.legal_balls)
            .toFixed(2)
        : "0.00";

      return `The current run rate is ${runRate} runs per over.`;
    }

    case "WICKETS":
      return `${match.wickets} wickets have fallen in the current innings.`;

    case "OVERS": {
      const overs = Math.floor(
        match.legal_balls / 6
      );

      const balls = match.legal_balls % 6;

      return `The current innings has completed ${overs}.${balls} overs.`;
    }

    case "TARGET":
      return match.target !== null
        ? `The target is ${match.target} runs.`
        : "The target has not been set yet.";

    case "TOP_SCORER": {
      const result = await pool.query(
        `SELECT
           batter,
           SUM(batter_runs)::integer AS runs
         FROM balls
         WHERE match_id = $1
           AND cycle = $2
           AND seq <= $3
         GROUP BY batter
         ORDER BY runs DESC, batter ASC`,
        [
          matchId,
          match.cycle,
          match.last_seq
        ]
      );

      if (!result.rowCount) {
        return "No batting statistics are available yet.";
      }

      const highestRuns = result.rows[0].runs;

      const names = result.rows
        .filter(row => row.runs === highestRuns)
        .map(row => row.batter)
        .join(", ");

      return `The top scorer(s) in this match cycle: ${names}, with ${highestRuns} runs.`;
    }

    case "BOUNDARIES": {
      const result = await pool.query(
        `SELECT
           COUNT(*) FILTER (
             WHERE batter_runs = 4
           )::integer AS fours,

           COUNT(*) FILTER (
             WHERE batter_runs = 6
           )::integer AS sixes

         FROM balls
         WHERE match_id = $1
           AND cycle = $2
           AND seq <= $3`,
        [
          matchId,
          match.cycle,
          match.last_seq
        ]
      );

      const stats = result.rows[0];

      return `${stats.fours} fours and ${stats.sixes} sixes have been recorded in this match cycle.`;
    }

    default:
      return "I cannot answer that question using the available match data.";
  }
}