import { pool } from "../config/db";

import {
  canReserveAIRequest,
  type AIPurpose,
  type AIUsageCounters
} from "./aiBudgetPolicy";

export type { AIPurpose } from "./aiBudgetPolicy";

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

    // Serialize quota reservations.
    await client.query(
      "SELECT pg_advisory_xact_lock(67890)"
    );

    const result = await client.query<AIUsageCounters>(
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
           WHERE purpose IN ('commentary', 'summary')
             AND created_at >
               clock_timestamp() - INTERVAL '60 seconds'
         )::integer AS background_minute_used,

         COUNT(*) FILTER (
           WHERE purpose = 'moderation'
         )::integer AS moderation_daily,

         COUNT(*) FILTER (
           WHERE purpose = 'moderation'
             AND created_at >
               clock_timestamp() - INTERVAL '60 seconds'
         )::integer AS moderation_minute,

         COUNT(*) FILTER (
           WHERE purpose = 'interactive'
         )::integer AS interactive_daily,

         COUNT(*) FILTER (
           WHERE purpose = 'interactive'
             AND created_at >
               clock_timestamp() - INTERVAL '60 seconds'
         )::integer AS interactive_minute

       FROM ai_requests

       WHERE created_at >
         clock_timestamp() - INTERVAL '24 hours'`,
      [purpose]
    );

    if (
      !canReserveAIRequest(
        purpose,
        result.rows[0]
      )
    ) {
      throw new AIQuotaError(purpose);
    }

    // Record the actual reservation time.
    await client.query(
      `INSERT INTO ai_requests (
         purpose,
         created_at
       )
       VALUES ($1, clock_timestamp())`,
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