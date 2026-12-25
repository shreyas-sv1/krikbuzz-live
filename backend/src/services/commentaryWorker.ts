import { pool } from "../config/db";
import {
  generateCommentary,
  CommentaryBall
} from "./commentaryService";
import {
  broadcastMatchEvent,
  hasActiveViewers
} from "../websocket/hub";

let running = false;

const BATCH_SIZE = 10;
const INTERVAL_MS = 15000;

export async function processCommentaryBatch(
  matchId: string = "demo"
) {
  // Save AI quota when nobody is watching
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

  const commentaries = await generateCommentary(
    balls
  );

  for (const item of commentaries) {
    const updated = await pool.query(
      `UPDATE balls
       SET commentary = $3
       WHERE match_id = $1
         AND seq = $2
         AND commentary IS NULL
       RETURNING seq`,
      [
        matchId,
        item.seq,
        item.commentary
      ]
    );

    if (updated.rowCount) {
      broadcastMatchEvent(matchId, {
        type: "commentary",
        matchId,
        seq: item.seq,
        commentary: item.commentary,
        commentarySource: "ai"
      });
    }
  }

  console.log(
    `AI commentary generated for ${commentaries.length} balls`
  );
}

export function startCommentaryWorker() {
  if (running) return;

  running = true;

  console.log("AI commentary worker started");

  async function tick() {
    let delay = INTERVAL_MS;

    try {
      await processCommentaryBatch("demo");

    } catch (error) {
      console.error(
        "Commentary worker failed:",
        error
      );

      // Back off when the AI provider fails
      delay = 60000;
    }

    if (running) {
      setTimeout(tick, delay);
    }
  }

  void tick();
}