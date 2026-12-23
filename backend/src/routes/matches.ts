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

export default router;