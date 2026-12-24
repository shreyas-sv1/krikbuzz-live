import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";

import {
  authenticate,
  AuthRequest
} from "../middleware/auth";

import {
  subscribeToPush,
  unsubscribeFromPush,
  PushError
} from "../services/pushService";

const router = Router();

const pushLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false
});

// Only allow known browser push providers.
// Prevent requests to arbitrary or internal servers.
function isAllowedEndpoint(value: string) {
  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.hash
    ) {
      return false;
    }

    return (
      (
        url.hostname === "fcm.googleapis.com" &&
        url.pathname.startsWith("/fcm/send/")
      ) ||
      (
        url.hostname ===
          "updates.push.services.mozilla.com" &&
        url.pathname.startsWith("/wpush/")
      )
    );

  } catch {
    return false;
  }
}

const endpointSchema = z.string()
  .max(2048)
  .refine(
    isAllowedEndpoint,
    "Unsupported push notification endpoint"
  );

const subscriptionSchema = z.object({
  endpoint: endpointSchema,

  keys: z.object({
    p256dh: z.string()
      .regex(/^[A-Za-z0-9_-]{87}$/),

    auth: z.string()
      .regex(/^[A-Za-z0-9_-]{22}$/)
  })
});

// Return the public VAPID key
router.get("/:id/push/public-key", (req, res) => {
  const publicKey = process.env.VAPID_PUBLIC_KEY;

  if (!publicKey) {
    res.status(503).json({
      message: "Push notifications unavailable"
    });
    return;
  }

  res.json({ publicKey });
});

// Enable wicket notifications
router.post(
  "/:id/push/subscribe",
  authenticate,
  pushLimiter,

  async (req: AuthRequest, res) => {
    try {
      const matchId = req.params.id;

      if (typeof matchId !== "string") {
        res.status(400).json({
          message: "Invalid match ID"
        });
        return;
      }

      const parsed = subscriptionSchema.safeParse(
        req.body
      );

      if (!parsed.success) {
        res.status(400).json({
          message: "Invalid push subscription"
        });
        return;
      }

      if (!req.user) {
        res.status(401).json({
          message: "Authentication required"
        });
        return;
      }

      const result = await subscribeToPush(
        Number(req.user.id),
        matchId,
        parsed.data
      );

      res.status(201).json(result);

    } catch (error) {
      if (error instanceof PushError) {
        res.status(error.status).json({
          message: error.message
        });
        return;
      }

      console.error("Push subscription failed");

      res.status(500).json({
        message: "Unable to subscribe"
      });
    }
  }
);

// Disable wicket notifications
router.post(
  "/:id/push/unsubscribe",
  authenticate,
  pushLimiter,

  async (req: AuthRequest, res) => {
    try {
      const matchId = req.params.id;

      if (typeof matchId !== "string") {
        res.status(400).json({
          message: "Invalid match ID"
        });
        return;
      }

      const parsed = z.object({
        endpoint: endpointSchema
      }).safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({
          message: "Invalid endpoint"
        });
        return;
      }

      if (!req.user) {
        res.status(401).json({
          message: "Authentication required"
        });
        return;
      }

      const result = await unsubscribeFromPush(
        Number(req.user.id),
        matchId,
        parsed.data.endpoint
      );

      res.json(result);

    } catch {
      res.status(500).json({
        message: "Unable to unsubscribe"
      });
    }
  }
);

export default router;