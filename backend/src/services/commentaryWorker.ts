import { pool } from "../config/db";

import {
  generateCommentary,
  type CommentaryBall
} from "./commentaryService";

import { AIQuotaError } from "./aiBudget";

import {
  broadcastMatchEvent,
  hasActiveViewers
} from "../websocket/hub";

let running = false;

const BATCH_SIZE = 20;
const INTERVAL_MS = 45000;
const ERROR_BACKOFF_MS = 60000;

export async function processCommentaryBatch(
  matchId: string = "demo"
) {
  // Preserve AI quota when nobody is watching.
  if (!hasActiveViewers(matchId)) {
    return;
  }

  const result = await pool.query(
    `SELECT
       seq,
       innings,
       over_number AS "over",
       batter,
       bowler,
       batter_runs AS "batterRuns",
       extras,
       extras_type AS "extrasType",
       total_runs AS "totalRuns",
       is_wicket AS "isWicket",
       is_legal AS "isLegal"

     FROM balls

     WHERE match_id = $1
       AND commentary IS NULL

     ORDER BY seq DESC

     LIMIT $2`,
    [matchId, BATCH_SIZE]
  );

  if (!result.rowCount) {
    return;
  }

  const balls: CommentaryBall[] =
    result.rows.reverse();

  // AI runs independently of the live simulator.
  const commentaries =
    await generateCommentary(balls);

  if (!commentaries.length) {
    return;
  }

  const sequences = commentaries.map(
    item => item.seq
  );

  const texts = commentaries.map(
    item => item.commentary
  );

  // Persist all accepted commentary in one query.
  // Existing AI commentary is never overwritten.
  const updated = await pool.query(
    `UPDATE balls AS b

     SET commentary = incoming.commentary

     FROM UNNEST(
       $2::integer[],
       $3::text[]
     ) AS incoming(seq, commentary)

     WHERE b.match_id = $1
       AND b.seq = incoming.seq
       AND b.commentary IS NULL

     RETURNING b.seq, b.commentary`,
    [
      matchId,
      sequences,
      texts
    ]
  );

  // Persist first, then notify connected fans.
  for (const item of updated.rows) {
    broadcastMatchEvent(matchId, {
      type: "commentary",
      matchId,
      seq: item.seq,
      commentary: item.commentary,
      commentarySource: "ai"
    });
  }

  console.log(
    `AI commentary generated for ${updated.rowCount ?? 0} ` +
    `of ${balls.length} balls`
  );
}

export function startCommentaryWorker() {
  if (running) return;

  running = true;

  console.log("AI commentary worker started");

  async function tick() {
    const startedAt = Date.now();

    let minimumDelay = 1000;
    let interval = INTERVAL_MS;

    try {
      await processCommentaryBatch("demo");

    } catch (error) {
      minimumDelay = ERROR_BACKOFF_MS;
      interval = ERROR_BACKOFF_MS;

      if (error instanceof AIQuotaError) {
        console.warn(
          "AI commentary budget exhausted. " +
          "Instant commentary remains available."
        );

      } else {
        console.error(
          "Commentary worker failed:",
          error
        );
      }
    }

    const elapsed = Date.now() - startedAt;

    if (running) {
      setTimeout(
        tick,
        Math.max(
          minimumDelay,
          interval - elapsed
        )
      );
    }
  }

  void tick();
}