import WebSocket from "ws";

const API_URL = (
  process.env.TEST_API_URL ||
  "http://localhost:8080"
).replace(/\/+$/, "");

const WS_URL = API_URL.replace(/^http/, "ws");

const args = process.argv.slice(2);

const since = Number(
  args.find(arg => !arg.startsWith("--")) || 0
);

const verify = args.includes("--verify");

async function getLastSeq(): Promise<number> {
  const response = await fetch(
    `${API_URL}/api/matches`,
    {
      signal: AbortSignal.timeout(30000)
    }
  );

  if (!response.ok) {
    throw new Error("Unable to retrieve matches");
  }

  const data = await response.json();

  const match = data.matches.find(
    (item: { id: string }) => item.id === "demo"
  );

  if (!match) {
    throw new Error("Demo match not found");
  }

  return Number(match.lastSeq);
}

function captureThrough(
  fromSeq: number,
  targetSeq: number,
  requireLive = false
): Promise<number> {

  return new Promise((resolve, reject) => {
    const socket = new WebSocket(
      `${WS_URL}/ws?matchId=demo&since=${fromSeq}`,
      { handshakeTimeout: 30000 }
    );

    let lastSeq = fromSeq;
    let finished = false;

    const timer = setTimeout(() => {
      fail(
        new Error(
          `Replay timed out at sequence ${lastSeq}`
        )
      );
    }, 120000);

    function fail(error: Error) {
      if (finished) return;

      finished = true;
      clearTimeout(timer);

      socket.terminate();
      reject(error);
    }

    socket.on("open", () => {
      console.log(
        `Connected with since=${fromSeq}`
      );
    });

    socket.on("message", (raw) => {
      try {
        const event = JSON.parse(raw.toString());

        if (event.type !== "ball") return;

        if (event.seq !== lastSeq + 1) {
          fail(
            new Error(
              `Expected ${lastSeq + 1}, ` +
              `received ${event.seq}`
            )
          );

          return;
        }

        lastSeq = event.seq;

        if ((lastSeq - fromSeq) % 500 === 0) {
          console.log(
            `Verified ${lastSeq - fromSeq} deliveries`
          );
        }

        const isLive =
          typeof event.broadcastAt === "number";

        if (
          lastSeq >= targetSeq &&
          (!requireLive || isLive)
        ) {
          finished = true;
          clearTimeout(timer);

          socket.close();

          resolve(lastSeq);
        }

      } catch (error) {
        fail(
          error instanceof Error
            ? error
            : new Error(String(error))
        );
      }
    });

    socket.on("error", fail);

    socket.on("close", () => {
      if (!finished) {
        fail(
          new Error(
            `Connection closed at sequence ${lastSeq}`
          )
        );
      }
    });
  });
}

async function verifyReplay() {
  const latestSeq = await getLastSeq();

  if (since > latestSeq) {
    throw new Error("Invalid starting sequence");
  }

  console.log("===== LONG-HISTORY REPLAY TEST =====");
  console.log(`Latest stored sequence: ${latestSeq}`);

  const startedAt = performance.now();

  const replayedSeq = await captureThrough(
    since,
    Math.max(latestSeq, since + 1)
  );

  console.log(
    `Historical deliveries verified: ${replayedSeq - since}`
  );

  console.log(
    `Replay duration: ${
      (performance.now() - startedAt).toFixed(1)
    }ms`
  );

  console.log("\nDisconnecting for 15 seconds...");

  await new Promise(
    resolve => setTimeout(resolve, 15000)
  );

  const offlineSeq = await getLastSeq();

  if (offlineSeq <= replayedSeq) {
    throw new Error(
      "Simulator did not advance during disconnection"
    );
  }

  console.log(
    `Missed deliveries: ${offlineSeq - replayedSeq}`
  );

  console.log("Reconnecting...");

  const finalSeq = await captureThrough(
    replayedSeq,
    offlineSeq + 1,
    true
  );

  console.log("\n===== TEST RESULTS =====");

  console.log(
    `Historical deliveries: ${replayedSeq - since}`
  );

  console.log(
    `Missed deliveries recovered: ${offlineSeq - replayedSeq}`
  );

  console.log(`Final sequence: ${finalSeq}`);
  console.log("Sequence gaps: 0");
  console.log("Live delivery received: YES");
  console.log("LONG-HISTORY REPLAY TEST PASSED!");
}

function watchMatch() {
  const socket = new WebSocket(
    `${WS_URL}/ws?matchId=demo&since=${since}`
  );

  let lastSeq = since;

  socket.on("open", () => {
    console.log("WebSocket connected successfully!");
  });

  socket.on("message", (data) => {
    const ball = JSON.parse(data.toString());

    if (ball.type === "chat") {
      console.log(
        `[CHAT] ${ball.message.name}: ${ball.message.text}`
      );

      return;
    }

    if (ball.type === "leaderboard") {
      console.log("[LEADERBOARD] Rankings updated");
      console.table(ball.leaderboard);

      return;
    }

    if (ball.type !== "ball") return;

    if (ball.seq !== lastSeq + 1) {
      console.error("Sequence gap detected!");
      process.exitCode = 1;

      socket.close();
      return;
    }

    lastSeq = ball.seq;

    console.log(
      `Ball #${ball.seq} | ` +
      `${ball.score.runs}/${ball.score.wickets} | ` +
      `Overs: ${ball.score.overs}`
    );
  });

  socket.on("error", (error) => {
    console.error("WebSocket error:", error);
    process.exitCode = 1;
  });

  socket.on("close", () => {
    console.log(
      `Disconnected. Last sequence: ${lastSeq}`
    );
  });
}

if (
  !Number.isSafeInteger(since) ||
  since < 0
) {
  throw new Error("Invalid sequence number");
}

if (verify) {
  void verifyReplay().catch((error) => {
    console.error("Replay test FAILED:", error);

    process.exitCode = 1;
  });

} else {
  watchMatch();
}