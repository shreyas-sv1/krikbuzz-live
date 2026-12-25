import { pool } from "../config/db";
import {
  playBall,
  MatchState
} from "../engine/matchEngine";

import {
  initialBattingState
} from "../engine/batting";

import { settleOver } from "./predictionService";

import {
  fallbackCommentary
} from "./commentaryTemplates";

export async function playAndStoreBall(
  matchId: string = "demo"
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the match row
    const result = await client.query(
      `SELECT * FROM matches
       WHERE id = $1
       FOR UPDATE`,
      [matchId]
    );

    if (!result.rowCount) {
      throw new Error("Match not found");
    }

    const match = result.rows[0];

    const state: MatchState = {
      id: match.id,
      cycle: match.cycle,
      innings: match.current_innings,
      runs: match.runs,
      wickets: match.wickets,
      legalBalls: match.legal_balls,
      lastSeq: match.last_seq,
      target: match.target,
      status: match.status,
      teamOne: match.team_one,
      teamTwo: match.team_two,

      batting: {
        ...initialBattingState(),
        ...match.engine_state
      }
    };

    const { ball, nextState } = playBall(state);

    // Immediate data-grounded commentary
    const commentary =
      fallbackCommentary(ball);

    // Save the delivery
    const savedBall = await client.query(
      `INSERT INTO balls (
        match_id, seq, cycle, innings,
        over_number, batter, bowler,
        batter_runs, extras, extras_type,
        total_runs, is_wicket, is_legal, score
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13, $14
      )
      RETURNING created_at`,
      [
        ball.matchId,
        ball.seq,
        ball.cycle,
        ball.innings,
        ball.over,
        ball.batter,
        ball.bowler,
        ball.batterRuns,
        ball.extras,
        ball.extrasType,
        ball.totalRuns,
        ball.isWicket,
        ball.isLegal,
        JSON.stringify(ball.score)
      ]
    );

    // Update the match scoreboard
    await client.query(
      `UPDATE matches SET
        current_innings = $2,
        cycle = $3,
        runs = $4,
        wickets = $5,
        legal_balls = $6,
        last_seq = $7,
        target = $8,
        status = $9,
        engine_state = $10,
        updated_at = NOW()
      WHERE id = $1`,
      [
        matchId,
        nextState.innings,
        nextState.cycle,
        nextState.runs,
        nextState.wickets,
        nextState.legalBalls,
        nextState.lastSeq,
        nextState.target,
        nextState.status,
        JSON.stringify(nextState.batting)
      ]
    );

    const overCompleted =
      ball.isLegal &&
      ball.score.legalBalls % 6 === 0;

    if (
      overCompleted ||
      ball.score.inningsEnded
    ) {
      await settleOver(
        client,
        ball.matchId,
        ball.cycle,
        ball.innings,
        ball.over,
        ball.score.inningsEnded
      );
    }

    await client.query("COMMIT");

    return {
      ...ball,
      commentary,
      commentarySource: "template" as const,
      createdAt: savedBall.rows[0].created_at
    };

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
}

export async function getBallsSince(
  matchId: string,
  since: number,
  until?: number
) {
  const result = until === undefined
    ? await pool.query(
        `SELECT * FROM balls
         WHERE match_id = $1 AND seq > $2
         ORDER BY seq ASC`,
        [matchId, since]
      )
    : await pool.query(
        `SELECT * FROM balls
         WHERE match_id = $1
           AND seq > $2 AND seq <= $3
         ORDER BY seq ASC`,
        [matchId, since, until]
      );

  return result.rows.map((row) => {
    const ball = {
      type: "ball" as const,
      matchId: row.match_id,
      seq: row.seq,
      cycle: row.cycle,
      innings: row.innings,
      over: row.over_number,
      batter: row.batter,
      bowler: row.bowler,
      batterRuns: row.batter_runs,
      extras: row.extras,
      extrasType: row.extras_type,
      totalRuns: row.total_runs,
      isWicket: row.is_wicket,
      isLegal: row.is_legal,
      score: row.score,
      createdAt: row.created_at
    };

    const storedCommentary =
      typeof row.commentary === "string" &&
      row.commentary.trim()
        ? row.commentary
        : null;

    return {
      ...ball,

      commentary:
        storedCommentary ??
        fallbackCommentary(ball),

      commentarySource:
        storedCommentary !== null
          ? "ai" as const
          : "template" as const
    };
  });
}