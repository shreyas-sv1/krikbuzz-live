import { pool } from "../config/db";

export interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export class PushError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

// Store a notification subscription
export async function subscribeToPush(
  userId: number,
  matchId: string,
  subscription: PushSubscriptionData
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Prevent simultaneous subscription requests
    // from bypassing the device limit
    await client.query(
      "SELECT pg_advisory_xact_lock(54321, $1::integer)",
      [userId]
    );

    const match = await client.query(
      "SELECT id FROM matches WHERE id = $1",
      [matchId]
    );

    if (!match.rowCount) {
      throw new PushError(404, "Match not found");
    }

    const existing = await client.query(
      `SELECT id
       FROM push_subscriptions
       WHERE user_id = $1
         AND match_id = $2
         AND endpoint = $3`,
      [userId, matchId, subscription.endpoint]
    );

    if (!existing.rowCount) {
      const count = await client.query(
        `SELECT COUNT(*)::integer AS count
         FROM push_subscriptions
         WHERE user_id = $1`,
        [userId]
      );

      if (count.rows[0].count >= 5) {
        throw new PushError(
          429,
          "Maximum notification subscriptions reached"
        );
      }
    }

    const result = await client.query(
      `INSERT INTO push_subscriptions (
        user_id,
        match_id,
        endpoint,
        p256dh,
        auth
      )
      VALUES ($1, $2, $3, $4, $5)

      ON CONFLICT (match_id, endpoint)
      DO UPDATE SET
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        updated_at = NOW()

      WHERE push_subscriptions.user_id =
        EXCLUDED.user_id

      RETURNING id`,
      [
        userId,
        matchId,
        subscription.endpoint,
        subscription.keys.p256dh,
        subscription.keys.auth
      ]
    );

    if (!result.rowCount) {
      throw new PushError(
        409,
        "Subscription belongs to another account"
      );
    }

    await client.query("COMMIT");

    return {
      subscribed: true
    };

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
}

// Remove a notification subscription
export async function unsubscribeFromPush(
  userId: number,
  matchId: string,
  endpoint: string
) {
  await pool.query(
    `DELETE FROM push_subscriptions
     WHERE user_id = $1
       AND match_id = $2
       AND endpoint = $3`,
    [userId, matchId, endpoint]
  );

  return {
    subscribed: false
  };
}