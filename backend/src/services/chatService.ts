import { pool } from "../config/db";

export class ChatError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export async function createChatMessage(
  userId: number,
  matchId: string,
  text: string
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Prevent simultaneous requests bypassing rate limits
    await client.query(
      "SELECT pg_advisory_xact_lock(12345, $1::integer)",
      [userId]
    );

    const match = await client.query(
      "SELECT id FROM matches WHERE id = $1",
      [matchId]
    );

    if (!match.rowCount) {
      throw new ChatError(404, "Match not found");
    }

    // Count messages sent in the last 10 seconds
    const recent = await client.query(
      `SELECT COUNT(*)::integer AS count
       FROM chat_messages
       WHERE user_id = $1
         AND created_at >
           clock_timestamp() - INTERVAL '10 seconds'`,
      [userId]
    );

    if (recent.rows[0].count >= 5) {
      throw new ChatError(
        429,
        "Too many messages. Please wait."
      );
    }

    const result = await client.query(
      `WITH message AS (
        INSERT INTO chat_messages (
          user_id, match_id, text, created_at
        )
        VALUES ($1, $2, $3, clock_timestamp())
        RETURNING *
      )
      SELECT
        message.id,
        message.user_id AS "userId",
        message.match_id AS "matchId",
        users.name,
        message.text,
        message.created_at AS "createdAt"
      FROM message
      JOIN users ON users.id = message.user_id`,
      [userId, matchId, text]
    );

    await client.query("COMMIT");

    return result.rows[0];

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
}

// Retrieve the latest 50 messages
export async function getChatHistory(matchId: string) {
  const result = await pool.query(
    `SELECT
       c.id,
       c.user_id AS "userId",
       c.match_id AS "matchId",
       u.name,
       c.text,
       c.created_at AS "createdAt"
     FROM chat_messages c
     JOIN users u ON u.id = c.user_id
     WHERE c.match_id = $1
     ORDER BY c.id DESC
     LIMIT 50`,
    [matchId]
  );

  return result.rows.reverse();
}