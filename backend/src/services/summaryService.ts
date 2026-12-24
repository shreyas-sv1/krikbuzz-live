import { pool } from "../config/db";
import { askAI } from "./aiService";
import { broadcastMatchEvent } from "../websocket/hub";

export async function generateInningsSummary(
  matchId: string,
  cycle: number,
  innings: number,
  endSeq: number
) {
  // Avoid generating duplicate summaries
  const existing = await pool.query(
    `SELECT id FROM innings_summaries
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3`,
    [matchId, cycle, innings]
  );

  if (existing.rowCount) {
    return;
  }

  // Confirm the innings has actually ended
  const finalBall = await pool.query(
    `SELECT score FROM balls
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3
       AND seq = $4
       AND score->>'inningsEnded' = 'true'`,
    [matchId, cycle, innings, endSeq]
  );

  if (!finalBall.rowCount) {
    return;
  }

  // Calculate statistics from stored deliveries
  const result = await pool.query(
    `SELECT
       COALESCE(SUM(total_runs), 0)::integer AS runs,

       COUNT(*) FILTER (
         WHERE is_wicket
       )::integer AS wickets,

       COUNT(*) FILTER (
         WHERE is_legal
       )::integer AS legal_balls,

       COUNT(*) FILTER (
         WHERE batter_runs = 4
       )::integer AS fours,

       COUNT(*) FILTER (
         WHERE batter_runs = 6
       )::integer AS sixes,

       COALESCE(SUM(extras), 0)::integer AS extras

     FROM balls
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3
       AND seq <= $4`,
    [matchId, cycle, innings, endSeq]
  );

  const stats = result.rows[0];

  // Find the highest-scoring batter
  const batting = await pool.query(
    `SELECT
       batter,
       SUM(batter_runs)::integer AS runs
     FROM balls
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3
       AND seq <= $4
     GROUP BY batter
     ORDER BY runs DESC, batter ASC`,
    [matchId, cycle, innings, endSeq]
  );

  const overs =
    `${Math.floor(stats.legal_balls / 6)}.` +
    `${stats.legal_balls % 6}`;

  const runRate = stats.legal_balls > 0
    ? (stats.runs * 6 / stats.legal_balls).toFixed(2)
    : "0.00";

  const team = finalBall.rows[0].score.battingTeam;

  // Prepare verified highlight candidates
  const facts = [
    {
      id: "score",
      text: `${team} finished on ${stats.runs}/${stats.wickets} in ${overs} overs.`
    },
    {
      id: "boundaries",
      text: `The innings included ${stats.fours} fours and ${stats.sixes} sixes.`
    },
    {
      id: "run_rate",
      text: `The innings run rate was ${runRate}.`
    },
    {
      id: "extras",
      text: `${stats.extras} runs came from extras.`
    }
  ];

  if (batting.rowCount) {
    const highestRuns = batting.rows[0].runs;

    const names = batting.rows
      .filter(row => row.runs === highestRuns)
      .map(row => row.batter)
      .join(", ");

    facts.push({
      id: "top_scorer",
      text: `Top scorer(s): ${names}, with ${highestRuns} runs.`
    });
  }

  // Let AI select the three most important facts
  const response = await askAI(
    `You are a cricket analyst.
Select the three most important distinct highlights
from the supplied facts for an innings summary.

Return only a JSON array of three fact IDs.
Do not invent or modify any facts.

Example:
["score", "top_scorer", "boundaries"]`,
    JSON.stringify(facts),
    "summary"
  );

  const cleaned = response
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const selected = JSON.parse(cleaned);

  if (
    !Array.isArray(selected) ||
    selected.length !== 3 ||
    new Set(selected).size !== 3 ||
    selected.some(id =>
      !facts.some(fact => fact.id === id)
    )
  ) {
    throw new Error("Invalid AI innings summary");
  }

  const highlights = selected.map(
    id => facts.find(fact => fact.id === id)!.text
  );

  // Persist the summary
  const saved = await pool.query(
    `INSERT INTO innings_summaries (
       match_id, cycle, innings, end_seq, highlights
     )
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (match_id, cycle, innings)
     DO NOTHING
     RETURNING id`,
    [
      matchId,
      cycle,
      innings,
      endSeq,
      JSON.stringify(highlights)
    ]
  );

  if (saved.rowCount) {
    broadcastMatchEvent(matchId, {
      type: "innings_summary",
      matchId,
      cycle,
      innings,
      endSeq,
      highlights
    });

    console.log(
      `AI summary generated: Cycle ${cycle}, Innings ${innings}`
    );
  }

  return highlights;
}