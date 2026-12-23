import { pool } from "./config/db";
import {
  generateInningsSummary
} from "./services/summaryService";

async function testSummary() {
  try {
    const result = await pool.query(
      `SELECT
         b.match_id,
         b.cycle,
         b.innings,
         b.seq
       FROM balls b
       WHERE b.match_id = 'demo'
         AND b.score->>'inningsEnded' = 'true'
         AND NOT EXISTS (
           SELECT 1 FROM innings_summaries s
           WHERE s.match_id = b.match_id
             AND s.cycle = b.cycle
             AND s.innings = b.innings
         )
       ORDER BY b.seq DESC
       LIMIT 1`
    );

    if (!result.rowCount) {
      console.log("No unsummarized completed innings found.");
      return;
    }

    const ball = result.rows[0];

    const summary = await generateInningsSummary(
      ball.match_id,
      ball.cycle,
      ball.innings,
      Number(ball.seq)
    );

    console.log("AI innings summary:");
    console.log(JSON.stringify(summary, null, 2));

  } catch (error) {
    console.error("Summary test failed:", error);
    process.exitCode = 1;

  } finally {
    await pool.end();
  }
}

void testSummary();