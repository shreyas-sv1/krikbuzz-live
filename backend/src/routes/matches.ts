import { Router } from "express";
import { pool } from "../config/db";
import { calculateScore } from "../engine/cricket";
import { getBallsSince } from "../services/matchService";
import {
  authenticate,
  requireAdmin
} from "../middleware/auth";

import {
  simulateBall
} from "../simulator/ballSimulator";
import { z } from "zod";
import { AuthRequest } from "../middleware/auth";

import {
  submitPrediction,
  getPredictionWindow,
  PredictionError
} from "../services/predictionService";
import { getLeaderboard } from "../services/predictionService";
import {
  createChatMessage,
  getChatHistory,
  ChatError
} from "../services/chatService";

import { broadcastMatchEvent } from "../websocket/hub";

import { askMatch } from "../services/askService";

const router = Router();

// Get all matches
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM matches ORDER BY created_at DESC"
    );

    const matches = result.rows.map((match) => ({
      id: match.id,
      teamOne: match.team_one,
      teamTwo: match.team_two,
      innings: match.current_innings,
      cycle: match.cycle,
      status: match.status,
      target: match.target,
      lastSeq: match.last_seq,
      score: calculateScore(
        match.runs,
        match.wickets,
        match.legal_balls
      )
    }));

    res.json({ matches });

  } catch (error) {
    console.error("Fetch matches failed:", error);
    res.status(500).json({
      message: "Failed to fetch matches"
    });
  }
});

// Get all deliveries after a sequence number
router.get("/:id/balls", async (req, res) => {
  try {
    const matchId = req.params.id;

    if (typeof matchId !== "string" || !matchId) {
      res.status(400).json({
        message: "Invalid match ID"
      });
      return;
    }
    const rawSince = req.query.since ?? "0";

    if (
      typeof rawSince !== "string" ||
      !/^\d+$/.test(rawSince) ||
      Number(rawSince) > 2147483647
    ) {
      res.status(400).json({
        message: "Invalid sequence number"
      });
      return;
    }

    const since = Number(rawSince);

    const match = await pool.query(
      "SELECT id FROM matches WHERE id = $1",
      [matchId]
    );

    if (!match.rowCount) {
      res.status(404).json({
        message: "Match not found"
      });
      return;
    }

    const balls = await getBallsSince(matchId, since);

    res.json({ balls });

  } catch (error) {
    console.error("Fetch balls failed:", error);
    res.status(500).json({
      message: "Failed to fetch balls"
    });
  }
});
router.post(
  "/:id/simulate",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const matchId = req.params.id;

      if (typeof matchId !== "string" || !matchId) {
        res.status(400).json({
          message: "Invalid match ID"
        });
        return;
      }

      const result = await pool.query(
        "SELECT id FROM matches WHERE id = $1",
        [matchId]
      );

      if (!result.rowCount) {
        res.status(404).json({
          message: "Match not found"
        });
        return;
      }

      const ball = await simulateBall(matchId);

      res.json({ ball });

    } catch (error) {
      console.error("Simulation failed:", error);

      res.status(500).json({
        message: "Failed to simulate delivery"
      });
    }
  }
);
const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(20),
  bucket: z.enum(["0-5", "6-10", "11+"])
});

// Submit a prediction
router.post(
  "/:id/predictions",
  authenticate,
  async (req: AuthRequest, res) => {
    try {
      const matchId = req.params.id;
      const parsed = predictionSchema.safeParse(req.body);

      if (typeof matchId !== "string" || !parsed.success) {
        res.status(400).json({
          message: "Invalid prediction details"
        });
        return;
      }

      if (!req.user) {
        res.status(401).json({
          message: "Authentication required"
        });
        return;
      }

      const { innings, over, bucket } = parsed.data;

      const prediction = await submitPrediction(
        req.user.id,
        matchId,
        innings,
        over,
        bucket
      );

      res.status(201).json({ prediction });

    } catch (error) {
      if (error instanceof PredictionError) {
        res.status(error.status).json({
          message: error.message
        });
        return;
      }

      console.error("Prediction failed:", error);

      res.status(500).json({
        message: "Failed to submit prediction"
      });
    }
  }
);

// Get the currently available prediction window
router.get("/:id/prediction-window", async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const window = await getPredictionWindow(
      client,
      req.params.id
    );

    await client.query("COMMIT");

    res.json({ window });

  } catch (error) {
    await client.query("ROLLBACK");

    if (error instanceof PredictionError) {
      res.status(error.status).json({
        message: error.message
      });
      return;
    }

    res.status(500).json({
      message: "Failed to fetch prediction window"
    });

  } finally {
    client.release();
  }
});
// Get the live leaderboard
router.get("/:id/leaderboard", async (req, res) => {
  try {
    const leaderboard = await getLeaderboard(req.params.id);

    res.json({ leaderboard });

  } catch (error) {
    console.error("Leaderboard failed:", error);

    res.status(500).json({
      message: "Failed to fetch leaderboard"
    });
  }
});

// Get the logged-in user's prediction history
router.get(
  "/:id/predictions",
  authenticate,
  async (req: AuthRequest, res) => {
    try {
      const result = await pool.query(
        `SELECT * FROM predictions
         WHERE user_id = $1 AND match_id = $2
         ORDER BY created_at DESC
         LIMIT 20`,
        [req.user!.id, req.params.id]
      );

      res.json({ predictions: result.rows });

    } catch (error) {
      res.status(500).json({
        message: "Failed to fetch predictions"
      });
    }
  }
);
const chatSchema = z.object({
  text: z.string().trim().min(1).max(500)
});

// Send a chat message
router.post(
  "/:id/chat",
  authenticate,
  async (req: AuthRequest, res) => {
    try {
      const matchId = req.params.id;
      const parsed = chatSchema.safeParse(req.body);

      if (typeof matchId !== "string" || !parsed.success) {
        res.status(400).json({
          message: "Invalid chat message"
        });
        return;
      }

      if (!req.user) {
        res.status(401).json({
          message: "Authentication required"
        });
        return;
      }

      const message = await createChatMessage(
        req.user.id,
        matchId,
        parsed.data.text
      );

      broadcastMatchEvent(matchId, {
        type: "chat",
        matchId,
        message
      });

      res.status(201).json({ message });

    } catch (error) {
      if (error instanceof ChatError) {
        res.status(error.status).json({
          message: error.message
        });
        return;
      }

      console.error("Chat failed:", error);

      res.status(500).json({
        message: "Failed to send message"
      });
    }
  }
);

// Retrieve chat history
router.get("/:id/chat", async (req, res) => {
  try {
    const messages = await getChatHistory(req.params.id);

    res.json({ messages });

  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch chat history"
    });
  }
});
const askSchema = z.object({
  question: z.string().trim().min(2).max(300)
});

router.post("/:id/ask", async (req, res) => {
  try {
    const matchId = req.params.id;

    if (typeof matchId !== "string") {
      res.status(400).json({
        message: "Invalid match ID"
      });
      return;
    }

    const parsed = askSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        message: "Question must contain 2 to 300 characters"
      });
      return;
    }

    const answer = await askMatch(
      matchId,
      parsed.data.question
    );

    res.json({ answer });

  } catch (error) {
    console.error("Ask the Match failed:", error);

    res.status(503).json({
      message: "AI service temporarily unavailable"
    });
  }
});
router.get("/:id/summaries", async (req, res) => {
  try {
    const matchId = req.params.id;

    if (typeof matchId !== "string") {
      res.status(400).json({
        message: "Invalid match ID"
      });
      return;
    }

    const result = await pool.query(
      `SELECT
         match_id AS "matchId",
         cycle,
         innings,
         end_seq AS "endSeq",
         highlights,
         created_at AS "createdAt"
       FROM innings_summaries
       WHERE match_id = $1
       ORDER BY end_seq DESC
       LIMIT 2`,
      [matchId]
    );

    res.json({
      summaries: result.rows.map(row => ({
        ...row,
        endSeq: Number(row.endSeq)
      }))
    });

  } catch (error) {
    console.error("Summary retrieval failed:", error);

    res.status(500).json({
      message: "Failed to retrieve innings summaries"
    });
  }
});
export default router;