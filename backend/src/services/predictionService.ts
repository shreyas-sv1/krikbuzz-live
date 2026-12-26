import { PoolClient } from "pg";
import { pool } from "../config/db";
import {
  PredictionBucket,
  calculatePredictionPoints
} from "../engine/prediction";

export class PredictionError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

// Get the available prediction window
interface WindowMatch {
  cycle: number;
  current_innings: number;
  legal_balls: number;
  status: string;
}

// Shared prediction-window calculation
function resolvePredictionWindow(
  match: WindowMatch,
  started: boolean
) {
  if (match.status === "innings_break") {
    return {
      cycle: match.cycle,
      innings: 2,
      over: 1
    };
  }

  if (match.status === "completed") {
    return {
      cycle: match.cycle + 1,
      innings: 1,
      over: 1
    };
  }

  const currentOver =
    Math.floor(match.legal_balls / 6) + 1;

  if (!started) {
    return {
      cycle: match.cycle,
      innings: match.current_innings,
      over: currentOver
    };
  }

  if (currentOver === 20) {
    return {
      cycle: match.current_innings === 1
        ? match.cycle
        : match.cycle + 1,

      innings:
        match.current_innings === 1 ? 2 : 1,

      over: 1
    };
  }

  return {
    cycle: match.cycle,
    innings: match.current_innings,
    over: currentOver + 1
  };
}

// Used by prediction submissions.
// Keep the exclusive row lock for race protection.
export async function getPredictionWindow(
  client: PoolClient,
  matchId: string
) {
  const result = await client.query(
    `SELECT * FROM matches
     WHERE id = $1
     FOR UPDATE`,
    [matchId]
  );

  if (!result.rowCount) {
    throw new PredictionError(
      404,
      "Match not found"
    );
  }

  const match = result.rows[0];

  if (
    match.status === "innings_break" ||
    match.status === "completed"
  ) {
    return resolvePredictionWindow(match, false);
  }

  const currentOver =
    Math.floor(match.legal_balls / 6) + 1;

  const started = await client.query(
    `SELECT 1 FROM balls
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3
       AND over_number = $4
     LIMIT 1`,
    [
      matchId,
      match.cycle,
      match.current_innings,
      currentOver
    ]
  );

  return resolvePredictionWindow(
    match,
    Boolean(started.rowCount)
  );
}

// Used by public prediction-window reads.
// One consistent SQL snapshot without exclusive row locking.
export async function getPublicPredictionWindow(
  matchId: string
) {
  const result = await pool.query(
    `SELECT
       m.cycle,
       m.current_innings,
       m.legal_balls,
       m.status,

       EXISTS (
         SELECT 1
         FROM balls b
         WHERE b.match_id = m.id
           AND b.cycle = m.cycle
           AND b.innings = m.current_innings
           AND b.over_number = (m.legal_balls / 6) + 1
       ) AS started

     FROM matches m
     WHERE m.id = $1`,
    [matchId]
  );

  if (!result.rowCount) {
    throw new PredictionError(
      404,
      "Match not found"
    );
  }

  const match = result.rows[0];

  return resolvePredictionWindow(
    match,
    match.started
  );
}

// Submit a prediction
export async function submitPrediction(
  userId: number,
  matchId: string,
  innings: number,
  over: number,
  bucket: PredictionBucket
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const window = await getPredictionWindow(
      client,
      matchId
    );

    if (
      innings !== window.innings ||
      over !== window.over
    ) {
      throw new PredictionError(
        409,
        "Prediction window closed or invalid over"
      );
    }

    const result = await client.query(
      `INSERT INTO predictions (
        user_id, match_id, cycle, innings,
        over_number, bucket
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (
        user_id, match_id, cycle,
        innings, over_number
      ) DO NOTHING
      RETURNING *`,
      [
        userId,
        matchId,
        window.cycle,
        innings,
        over,
        bucket
      ]
    );

    if (!result.rowCount) {
      throw new PredictionError(
        409,
        "You have already predicted this over"
      );
    }

    await client.query("COMMIT");

    return result.rows[0];

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
}

// Settle predictions after an over ends
export async function settleOver(
  client: PoolClient,
  matchId: string,
  cycle: number,
  innings: number,
  over: number,
  inningsEnded: boolean
) {
  // Calculate all runs scored in the over
  const result = await client.query(
    `SELECT COALESCE(SUM(total_runs), 0)::integer AS runs
     FROM balls
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3
       AND over_number = $4`,
    [matchId, cycle, innings, over]
  );

  const actualRuns = result.rows[0].runs;

  const pointsLow = calculatePredictionPoints(
    "0-5",
    actualRuns
  );

  const pointsMedium = calculatePredictionPoints(
    "6-10",
    actualRuns
  );

  const pointsHigh = calculatePredictionPoints(
    "11+",
    actualRuns
  );

  // Award points only once
  // Explicit integer casting fixes PostgreSQL error 42804
  await client.query(
    `UPDATE predictions
     SET points = CASE bucket
       WHEN '0-5' THEN $5::integer
       WHEN '6-10' THEN $6::integer
       WHEN '11+' THEN $7::integer
     END,
     status = 'settled'
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3
       AND over_number = $4
       AND status = 'pending'`,
    [
      matchId,
      cycle,
      innings,
      over,
      pointsLow,
      pointsMedium,
      pointsHigh
    ]
  );

  // Cancel predictions for overs that won't be played
  if (inningsEnded) {
    await client.query(
      `UPDATE predictions
       SET status = 'cancelled'
       WHERE match_id = $1
         AND cycle = $2
         AND innings = $3
         AND over_number > $4
         AND status = 'pending'`,
      [matchId, cycle, innings, over]
    );
  }

  return actualRuns;
}

// Get the match leaderboard
export async function getLeaderboard(matchId: string) {
  const result = await pool.query(
    `SELECT
       u.id AS "userId",
       u.name,
       SUM(p.points)::integer AS points,
       COUNT(*)::integer AS "settledPredictions",
       (COUNT(*) FILTER (
         WHERE p.points = 10
       ))::integer AS "correctPredictions"
     FROM predictions p
     JOIN users u ON u.id = p.user_id
     WHERE p.match_id = $1
       AND p.status = 'settled'
     GROUP BY u.id, u.name
     ORDER BY
       points DESC,
       "correctPredictions" DESC,
       u.id ASC`,
    [matchId]
  );

  return result.rows.map((user, index) => ({
    rank: index + 1,
    ...user
  }));
}