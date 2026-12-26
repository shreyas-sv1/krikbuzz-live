import { pool } from "../config/db";
import { moderateMessage } from "./moderationService";

export class ChatError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

// Protect the AI service from excessive requests
const moderationAttempts = new Map<number, number[]>();

function checkModerationRateLimit(userId: number) {
  const now = Date.now();

  const recent = (
    moderationAttempts.get(userId) || []
  ).filter(time => now - time < 10000);

  if (recent.length >= 5) {
    throw new ChatError(
      429,
      "Too many messages. Please wait."
    );
  }

  recent.push(now);

  moderationAttempts.set(userId, recent);

  // Remove expired entries to avoid memory growth
  setTimeout(() => {
    if (moderationAttempts.get(userId) === recent) {
      moderationAttempts.delete(userId);
    }
  }, 10000).unref();
}

export async function createChatMessage(
  userId: number,
  matchId: string,
  text: string
) {
  // Rate limit before calling AI
  checkModerationRateLimit(userId);

  // Verify that the match exists
  const existingMatch = await pool.query(
    "SELECT id FROM matches WHERE id = $1",
    [matchId]
  );

  if (!existingMatch.rowCount) {
    throw new ChatError(404, "Match not found");
  }

  // AI moderation outside the database transaction
  let allowed: boolean;

  try {
    allowed = await moderateMessage(text);

  } catch (error) {
    console.error("AI moderation failed:", error);

    throw new ChatError(
      503,
      "Chat moderation temporarily unavailable. Try a quick-chat message."
    );
  }

  if (!allowed) {
    throw new ChatError(
      422,
      "Message blocked by AI moderation"
    );
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Prevent simultaneous requests bypassing
    // the database rate limit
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
export async function getChatHistory(
  matchId: string
) {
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