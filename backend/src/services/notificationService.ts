import webpush from "web-push";
import { pool } from "../config/db";

import {
  crossedMilestone,
  isFiveWicketHaul
} from "../engine/milestones";

interface NotificationBall {
  matchId: string;
  seq: number;
  cycle: number;
  innings: number;
  batter: string;
  bowler: string;
  batterRuns: number;
  isWicket: boolean;

  score: {
    runs: number;
    wickets: number;
    overs: string;
  };
}

type NotificationKind =
  | "wicket"
  | "half_century"
  | "century"
  | "five_wickets";

interface CricketNotification {
  kind: NotificationKind;
  title: string;
  body: string;
}

// Detect milestones using stored cricket data
async function detectMilestones(
  ball: NotificationBall
): Promise<CricketNotification[]> {
  const notifications: CricketNotification[] = [];

  if (ball.isWicket) {
    notifications.push({
      kind: "wicket",
      title: "🏏 WICKET!",
      body:
        `${ball.batter} is out! ` +
        `Score: ${ball.score.runs}/` +
        `${ball.score.wickets} ` +
        `(${ball.score.overs} overs)`
    });

    const result = await pool.query(
      `SELECT COUNT(*)::integer AS wickets
       FROM balls
       WHERE match_id = $1
         AND cycle = $2
         AND innings = $3
         AND bowler = $4
         AND seq <= $5
         AND is_wicket = TRUE`,
      [
        ball.matchId,
        ball.cycle,
        ball.innings,
        ball.bowler,
        ball.seq
      ]
    );

    const wickets = result.rows[0].wickets;

    if (isFiveWicketHaul(wickets))  {
      notifications.push({
        kind: "five_wickets",

        title: "⭐ FIVE-WICKET HAUL!",

        body:
          `${ball.bowler} has taken ` +
          `5 wickets in this innings!`
      });
    }
  }

  // Check individual batting milestones
  if (ball.batterRuns > 0) {
    const result = await pool.query(
      `SELECT COALESCE(
         SUM(batter_runs), 0
       )::integer AS runs
       FROM balls
       WHERE match_id = $1
         AND cycle = $2
         AND innings = $3
         AND batter = $4
         AND seq <= $5`,
      [
        ball.matchId,
        ball.cycle,
        ball.innings,
        ball.batter,
        ball.seq
      ]
    );

    const runs = result.rows[0].runs;

    const previousRuns =
      runs - ball.batterRuns;

    // Half-century crossed
    if (crossedMilestone(previousRuns, runs, 50)) {
      notifications.push({
        kind: "half_century",

        title: "🔥 HALF-CENTURY!",

        body:
          `${ball.batter} reaches ${runs} runs!`
      });
    }

    // Century crossed
    if (crossedMilestone(previousRuns, runs, 100)) {
      notifications.push({
        kind: "century",

        title: "💯 CENTURY!",

        body:
          `${ball.batter} reaches ${runs} runs!`
      });
    }
  }

  return notifications;
}

// Send notifications without blocking the live feed
export async function sendCricketNotifications(
  ball: NotificationBall
) {
  if (!ball.isWicket && ball.batterRuns === 0) {
    return;
  }

  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) {
    return;
  }

  const subscriptions = await pool.query(
    `SELECT id, endpoint, p256dh, auth
     FROM push_subscriptions
     WHERE match_id = $1`,
    [ball.matchId]
  );

  // No subscribers — avoid unnecessary work
  if (!subscriptions.rowCount) {
    return;
  }

  const notifications =
    await detectMilestones(ball);

  for (const notification of notifications) {
    // Prevent duplicate dispatch
    const claimed = await pool.query(
      `INSERT INTO push_notification_events (
        match_id, seq, kind
      )
      VALUES ($1, $2, $3)
      ON CONFLICT DO NOTHING
      RETURNING seq`,
      [
        ball.matchId,
        ball.seq,
        notification.kind
      ]
    );

    if (!claimed.rowCount) {
      continue;
    }

    const payload = JSON.stringify({
      title: notification.title,
      body: notification.body,

      tag:
        `${ball.matchId}-` +
        `${ball.seq}-` +
        notification.kind,

      url: "/"
    });

    // Send in batches to limit concurrency
    const batchSize = 10;

    for (
      let index = 0;
      index < subscriptions.rows.length;
      index += batchSize
    ) {
      const batch = subscriptions.rows.slice(
        index,
        index + batchSize
      );

      await Promise.all(
        batch.map(async (row) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: row.endpoint,

                keys: {
                  p256dh: row.p256dh,
                  auth: row.auth
                }
              },
              payload,
              {
                vapidDetails: {
                  subject,
                  publicKey,
                  privateKey
                },

                TTL: 60,
                urgency: "high",
                timeout: 5000
              }
            );

          } catch (error) {
            const statusCode = (
              error as { statusCode?: number }
            ).statusCode;

            // Remove expired subscriptions
            if (
              statusCode === 404 ||
              statusCode === 410
            ) {
              await pool.query(
                `DELETE FROM push_subscriptions
                 WHERE id = $1`,
                [row.id]
              );

            } else {
              console.error(
                "Push notification failed:",
                statusCode ?? "Unknown error"
              );
            }
          }
        })
      );
    }

    console.log(
      `Push event: ${notification.kind} | ` +
      `Ball #${ball.seq}`
    );
  }
}