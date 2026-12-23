import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import { createServer } from "node:http";
import { startSimulator } from "./simulator/ballSimulator";

import authRoutes from "./routes/auth";
import matchRoutes from "./routes/matches";
import { initializeWebSocket } from "./websocket/hub";

import { startCommentaryWorker } from "./services/commentaryWorker";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 8080);

app.use(cors());
app.use(helmet());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);

// Create a shared HTTP server
const server = createServer(app);

// Initialize WebSocket hub
initializeWebSocket(server);

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);

  startSimulator();
  startCommentaryWorker();
});