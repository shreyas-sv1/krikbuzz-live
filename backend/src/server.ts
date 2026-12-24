import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import { rateLimit } from "express-rate-limit";
import { createServer } from "node:http";

import { startSimulator } from "./simulator/ballSimulator";
import { startCommentaryWorker } from "./services/commentaryWorker";
import { initializeWebSocket } from "./websocket/hub";

import authRoutes from "./routes/auth";
import matchRoutes from "./routes/matches";

import pushRoutes from "./routes/push";

dotenv.config();

const app = express();

const trustProxyHops = Number(
  process.env.TRUST_PROXY_HOPS || 0
);

if (
  !Number.isInteger(trustProxyHops) ||
  trustProxyHops < 0 ||
  trustProxyHops > 5
) {
  throw new Error("Invalid TRUST_PROXY_HOPS");
}

app.set(
  "trust proxy",
  trustProxyHops === 0 ? false : trustProxyHops
);

const PORT = Number(process.env.PORT || 8080);

// CORS configuration
const allowedOrigins = (
  process.env.FRONTEND_ORIGINS ||
  "http://localhost:5173"
)
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization"
  ]
}));

// Security middleware
app.use(helmet());
app.use(express.json());

// Authentication rate limiter
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many authentication attempts. Please try again later."
  }
});

// AI request rate limiter
const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many AI questions. Please wait a minute."
  }
});

// Apply rate limiters
app.use("/api/auth/signup", authLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/matches/:id/ask", askLimiter);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Server clock calibration for performance testing
app.get("/api/time", (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  res.json({
    serverTime: Date.now()
  });
});
app.get("/api/proxy-check", (req, res) => {
  const forwarded = (
    req.get("X-Forwarded-For") || ""
  )
    .split(",")
    .map(ip => ip.trim())
    .filter(Boolean);

  const cloudflareIP =
    req.get("CF-Connecting-IP")?.trim();

  const index = cloudflareIP
    ? forwarded.lastIndexOf(cloudflareIP)
    : -1;

  res.setHeader("Cache-Control", "no-store");

  res.json({
    configuredHops: trustProxyHops,
    forwardedHops: forwarded.length,
    matchingHopCount:
      index >= 0
        ? forwarded.length - index
        : null,
    clientIPMatches:
      Boolean(
        cloudflareIP &&
        req.ip === cloudflareIP
      )
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", pushRoutes);
app.use("/api/matches", matchRoutes);

// Create a shared HTTP server
const server = createServer(app);

// Initialize WebSocket hub
initializeWebSocket(server);

// Start the server
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);

  startSimulator();
  startCommentaryWorker();
});