import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { pool } from "../config/db";
import {
  authenticate,
  AuthRequest
} from "../middleware/auth";
import {
  isValidDisplayName
} from "../services/moderationRules";
const router = Router();

const signupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must not exceed 72 bytes"
  )
});

router.post("/signup", async (req, res) => {
  try {
    const parsed = signupSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        message: "Invalid signup details"
      });
      return;
    }

    const { name, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();
    if (!isValidDisplayName(name)) {
      res.status(422).json({
        message: "Please choose an appropriate display name."
      });

      return;
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET is missing");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'fan')
       ON CONFLICT (email) DO NOTHING
       RETURNING id, name, email, role`,
      [name, email, passwordHash]
    );

    if (!result.rowCount) {
      res.status(409).json({
        message: "Email already registered"
      });
      return;
    }

    const user = result.rows[0];

    const token = jwt.sign(
      { role: user.role },
      secret,
      {
        subject: String(user.id),
        expiresIn: "7d",
        algorithm: "HS256"
      }
    );

    res.status(201).json({ token, user });

  } catch (error) {
    console.error("Signup failed:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
});

const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72
  )
});

router.post("/login", async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ message: "Invalid login details" });
      return;
    }

    const { password } = parsed.data;
    const email = parsed.data.email.toLowerCase();

    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(
      password, user.password_hash
    ))) {
      res.status(401).json({
        message: "Invalid email or password"
      });
      return;
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET is missing");
    }

    const token = jwt.sign(
      { role: user.role },
      secret,
      {
        subject: String(user.id),
        expiresIn: "7d",
        algorithm: "HS256"
      }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error("Login failed:", error);
    res.status(500).json({
      message: "Internal server error"
    });
  }
});
router.get("/me", authenticate, (req: AuthRequest, res) => {
  res.json({
    user: req.user
  });
});

export default router;