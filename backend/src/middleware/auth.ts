import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db";

export interface AuthRequest extends Request {
  user?: {
    id: number;
    role: "fan" | "admin";
  };
}

export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  const token = req.headers.authorization?.match(
    /^Bearer\s+(\S+)$/i
  )?.[1];

  if (!token) {
    res.status(401).json({ message: "Token required" });
    return;
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    res.status(500).json({ message: "Server configuration error" });
    return;
  }

  let userId: number;

  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"]
    });

    if (typeof decoded === "string") {
      throw new Error("Invalid token");
    }

    userId = Number(decoded.sub);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      throw new Error("Invalid user ID");
    }

  } catch {
    res.status(401).json({
      message: "Invalid or expired token"
    });
    return;
  }

  try {
    const result = await pool.query(
      "SELECT id, role FROM users WHERE id = $1",
      [userId]
    );

    if (!result.rowCount) {
      res.status(401).json({ message: "User not found" });
      return;
    }

    req.user = result.rows[0];
    next();

  } catch {
    res.status(500).json({ message: "Authentication failed" });
  }
}

export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  if (req.user.role !== "admin") {
    res.status(403).json({ message: "Admin access required" });
    return;
  }

  next();
}