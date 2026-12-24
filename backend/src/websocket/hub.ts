import { Server } from "node:http";
import WebSocket, { WebSocketServer } from "ws";
import { pool } from "../config/db";
import { getBallsSince } from "../services/matchService";

interface BallMessage {
  type: "ball";
  matchId: string;
  seq: number;
  broadcastAt?: number;
}

interface Client {
  socket: WebSocket;
  matchId: string;
  lastSeq: number;
  replaying: boolean;
  buffer: BallMessage[];
}

const clients = new Map<WebSocket, Client>();
export function hasActiveViewers(
  matchId: string
): boolean {
  for (const client of clients.values()) {
    if (
      client.matchId === matchId &&
      client.socket.readyState === WebSocket.OPEN &&
      !client.replaying
    ) {
      return true;
    }
  }

  return false;
}

function sendBall(client: Client, ball: BallMessage) {
  if (client.socket.readyState !== WebSocket.OPEN) {
    return;
  }

  // Prevent duplicate deliveries
  if (ball.seq <= client.lastSeq) {
    return;
  }

  // Reconnect if a sequence is missing
  if (
    ball.seq !== client.lastSeq + 1 ||
    client.socket.bufferedAmount > 1024 * 1024
  ) {
    client.socket.close(1013, "Reconnect required");
    return;
  }

  client.socket.send(JSON.stringify(ball));
  client.lastSeq = ball.seq;
}

// Broadcast a new delivery to connected fans
export function broadcastBall(ball: BallMessage) {
  const message = {
    ...ball,
    broadcastAt: Date.now()
  };

  for (const client of clients.values()) {
    if (client.matchId !== ball.matchId) continue;

    if (client.replaying) {
      client.buffer.push(message);
    } else {
      sendBall(client, message);
    }
  }
}

export function initializeWebSocket(server: Server) {
  const wss = new WebSocketServer({
    server,
    path: "/ws"
  });

  wss.on("connection", async (socket, request) => {
    socket.on("close", () => {
      clients.delete(socket);
    });

    socket.on("error", () => {
      clients.delete(socket);
    });

    try {
      const url = new URL(
        request.url || "/ws",
        "http://localhost"
      );

      const matchId = url.searchParams.get("matchId") || "demo";
      const rawSince = url.searchParams.get("since") || "0";
      const since = Number(rawSince);

      if (
        !/^\d+$/.test(rawSince) ||
        !Number.isSafeInteger(since) ||
        since > 2147483647
      ) {
        socket.close(1008, "Invalid sequence");
        return;
      }

      const client: Client = {
        socket,
        matchId,
        lastSeq: since,
        replaying: true,
        buffer: []
      };

      // Register before retrieving historical balls
      clients.set(socket, client);

      const result = await pool.query(
        "SELECT last_seq FROM matches WHERE id = $1",
        [matchId]
      );

      if (!result.rowCount) {
        socket.close(1008, "Match not found");
        return;
      }

      const latestSeq = result.rows[0].last_seq;

      if (since > latestSeq) {
        socket.close(1008, "Invalid sequence");
        return;
      }

      // Replay previously missed deliveries
      const missedBalls = await getBallsSince(
        matchId,
        since,
        latestSeq
      );

      for (const ball of missedBalls) {
        sendBall(client, ball);
      }

      // Deliver balls generated during replay
      client.buffer.sort((a, b) => a.seq - b.seq);

      for (const ball of client.buffer) {
        sendBall(client, ball);
      }

      client.buffer = [];
      client.replaying = false;

      console.log(`WebSocket connected: ${matchId}`);

    } catch (error) {
      console.error("WebSocket error:", error);
      socket.close(1011, "Connection failed");
    }
  });

  console.log("WebSocket hub initialized");

  return wss;
}
export function broadcastMatchEvent(
  matchId: string,
  event: Record<string, unknown>
) {
  const message = JSON.stringify(event);

  for (const client of clients.values()) {
    if (
      client.matchId === matchId &&
      client.socket.readyState === WebSocket.OPEN
    ) {
      if (client.socket.bufferedAmount > 1024 * 1024) {
        client.socket.close(1013, "Reconnect required");
        continue;
      }

      client.socket.send(message);
    }
  }
}