import { pool } from "../config/db";

export type AIPurpose =
  | "commentary"
  | "summary"
  | "interactive";

const limits: Record<AIPurpose, number> = {
  commentary: 50,
  summary: 10,
  interactive: 95
};

const TOTAL_DAILY_LIMIT = 95;
const TOTAL_MINUTE_LIMIT = 9;
const BACKGROUND_MINUTE_LIMIT = 5;

export class AIQuotaError extends Error {
  constructor(purpose: AIPurpose) {
    super(
      `AI request budget exhausted for ${purpose}`
    );

    this.name = "AIQuotaError";
  }
}

export async function reserveAIRequest(
  purpose: AIPurpose
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Prevent concurrent requests bypassing the budget
    await client.query(
      "SELECT pg_advisory_xact_lock(67890)"
    );

    const result = await client.query(
      `SELECT
         COUNT(*)::integer AS total,

         COUNT(*) FILTER (
           WHERE purpose = $1
         )::integer AS used,

         COUNT(*) FILTER (
           WHERE created_at >
             clock_timestamp() - INTERVAL '60 seconds'
         )::integer AS minute_used,

         COUNT(*) FILTER (
           WHERE purpose <> 'interactive'
             AND created_at >
               clock_timestamp() - INTERVAL '60 seconds'
         )::integer AS background_minute_used

       FROM ai_requests

       WHERE created_at >
         clock_timestamp() - INTERVAL '24 hours'`,
      [purpose]
    );

    const {
      total,
      used,
      minute_used,
      background_minute_used
    } = result.rows[0];

    const isBackground =
      purpose !== "interactive";

    if (
      total >= TOTAL_DAILY_LIMIT ||
      used >= limits[purpose] ||
      minute_used >= TOTAL_MINUTE_LIMIT ||
      (
        isBackground &&
        background_minute_used >= BACKGROUND_MINUTE_LIMIT
      )
    ) {
      throw new AIQuotaError(purpose);
    }

    await client.query(
      `INSERT INTO ai_requests (purpose)
       VALUES ($1)`,
      [purpose]
    );

    await client.query("COMMIT");

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
}