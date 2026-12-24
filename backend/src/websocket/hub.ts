import { Server } from "node:http";
import WebSocket, { WebSocketServer } from "ws";
import { pool } from "../config/db";
import { getBallsSince } from "../services/matchService";

const REPLAY_BATCH_SIZE = 200;
const MAX_BUFFER_BYTES = 1024 * 1024;
const REPLAY_BUFFER_BYTES = 256 * 1024;
const REPLAY_WAIT_MS = 30000;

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
  pendingSeq: number;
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

// Wait for a slow client's outgoing buffer to drain
async function waitForReplayBuffer(
  client: Client
): Promise<boolean> {

  const startedAt = Date.now();

  while (
    client.socket.bufferedAmount > REPLAY_BUFFER_BYTES
  ) {
    if (
      client.socket.readyState !== WebSocket.OPEN
    ) {
      return false;
    }

    if (
      Date.now() - startedAt > REPLAY_WAIT_MS
    ) {
      client.socket.close(
        1013,
        "Replay connection too slow"
      );

      return false;
    }

    await new Promise(
      resolve => setTimeout(resolve, 25)
    );
  }

  return client.socket.readyState === WebSocket.OPEN;
}

function sendBall(
  client: Client,
  ball: BallMessage
): boolean {

  if (
    client.socket.readyState !== WebSocket.OPEN
  ) {
    return false;
  }

  // Ignore duplicate deliveries
  if (ball.seq <= client.lastSeq) {
    return true;
  }

  // Protect sequence consistency and memory
  if (
    ball.seq !== client.lastSeq + 1 ||
    client.socket.bufferedAmount > MAX_BUFFER_BYTES
  ) {
    client.socket.close(
      1013,
      "Reconnect required"
    );

    return false;
  }

  try {
    client.socket.send(JSON.stringify(ball));

    client.lastSeq = ball.seq;

    return true;

  } catch {
    client.socket.terminate();

    return false;
  }
}

// Broadcast a live delivery
export function broadcastBall(ball: BallMessage) {
  const message = {
    ...ball,
    broadcastAt: Date.now()
  };

  for (const client of clients.values()) {
    if (client.matchId !== ball.matchId) {
      continue;
    }

    if (client.replaying) {
      // Record the latest sequence without storing
      // an unlimited array of live balls in memory
      client.pendingSeq = Math.max(
        client.pendingSeq,
        ball.seq
      );

    } else {
      sendBall(client, message);
    }
  }
}

// Initialize WebSocket hub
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

      const matchId =
        url.searchParams.get("matchId") || "demo";

      const rawSince =
        url.searchParams.get("since") || "0";

      const since = Number(rawSince);

      if (
        !/^\d+$/.test(rawSince) ||
        !Number.isSafeInteger(since) ||
        since > 2147483647
      ) {
        socket.close(
          1008,
          "Invalid sequence"
        );

        return;
      }

      const client: Client = {
        socket,
        matchId,
        lastSeq: since,
        replaying: true,
        pendingSeq: since
      };

      // Register before loading history
      clients.set(socket, client);

      const result = await pool.query(
        `SELECT last_seq
         FROM matches
         WHERE id = $1`,
        [matchId]
      );

      if (!result.rowCount) {
        socket.close(1008, "Match not found");
        return;
      }

      const latestSeq = Number(
        result.rows[0].last_seq
      );

      if (since > latestSeq) {
        socket.close(
          1008,
          "Invalid sequence"
        );

        return;
      }

      // Include balls generated during initialization
      let targetSeq = Math.max(
        latestSeq,
        client.pendingSeq
      );

      // Replay history in smaller database batches
      while (client.lastSeq < targetSeq) {

        if (
          socket.readyState !== WebSocket.OPEN
        ) {
          return;
        }

        const batchEnd = Math.min(
          targetSeq,
          client.lastSeq + REPLAY_BATCH_SIZE
        );

        const missedBalls = await getBallsSince(
          matchId,
          client.lastSeq,
          batchEnd
        );

        if (!missedBalls.length) {
          socket.close(
            1013,
            "Replay sequence unavailable"
          );

          return;
        }

        for (const ball of missedBalls) {

          if (
            client.socket.bufferedAmount >
            REPLAY_BUFFER_BYTES
          ) {
            const writable =
              await waitForReplayBuffer(client);

            if (!writable) {
              return;
            }
          }

          if (!sendBall(client, ball)) {
            return;
          }
        }

        if (client.lastSeq !== batchEnd) {
          socket.close(
            1013,
            "Replay sequence incomplete"
          );

          return;
        }

        // Catch up with balls created during replay
        targetSeq = Math.max(
          latestSeq,
          client.pendingSeq
        );
      }

      // Historical replay completed
      client.replaying = false;

      console.log(
        `WebSocket connected: ${matchId}`
      );

    } catch (error) {
      console.error(
        "WebSocket error:",
        error
      );

      socket.close(
        1011,
        "Connection failed"
      );
    }
  });

  console.log("WebSocket hub initialized");

  return wss;
}

// Broadcast chat, leaderboard, commentary and summaries
export function broadcastMatchEvent(
  matchId: string,
  event: Record<string, unknown>
) {
  const message = JSON.stringify(event);

  for (const client of clients.values()) {
    if (
      client.matchId !== matchId ||
      client.socket.readyState !== WebSocket.OPEN
    ) {
      continue;
    }

    if (
      client.socket.bufferedAmount > MAX_BUFFER_BYTES
    ) {
      client.socket.close(
        1013,
        "Reconnect required"
      );

      continue;
    }

    try {
      client.socket.send(message);

    } catch {
      client.socket.terminate();
    }
  }
}