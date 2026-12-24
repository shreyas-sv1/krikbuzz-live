import WebSocket from "ws";

const CLIENT_COUNT = 50;
const BALL_COUNT = 10;

const API_URL =
  process.env.TEST_API_URL || "http://localhost:8080";

const WS_URL = API_URL.replace(/^http/, "ws");

interface BallEvent {
  type: string;
  seq: number;
  broadcastAt?: number;
}

// Use a monotonic local clock
const clockStart = Date.now();
const performanceStart = performance.now();

function now() {
  return clockStart +
    performance.now() - performanceStart;
}

async function calibrateClock() {
  let bestRTT = Infinity;
  let offset = 0;

  for (let i = 0; i < 7; i++) {
    const before = now();

    const response = await fetch(
      `${API_URL}/api/time`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Clock calibration failed");
    }

    const data = await response.json();
    const after = now();

    const rtt = after - before;

    if (rtt < bestRTT) {
      bestRTT = rtt;

      offset =
        data.serverTime - (before + after) / 2;
    }
  }

  return {
    offset,
    uncertainty: bestRTT / 2
  };
}

async function getLastSeq(): Promise<number> {
  const response = await fetch(`${API_URL}/api/matches`);

  if (!response.ok) {
    throw new Error("Unable to fetch matches");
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

async function testFanout() {
  const sockets: WebSocket[] = [];

  const received = new Map<
    number,
    Map<number, number>
  >();

  const broadcastTimes = new Map<number, number>();

  const gaps: string[] = [];

  try {
    const clock = await calibrateClock();

    console.log(
      `Clock offset: ${clock.offset.toFixed(2)}ms`
    );

    console.log(
      `Timing uncertainty: ±${clock.uncertainty.toFixed(2)}ms`
    );

    const initialSeq = await getLastSeq();

    console.log(`Connecting ${CLIENT_COUNT} clients...`);

    await Promise.all(
      Array.from(
        { length: CLIENT_COUNT },
        (_, clientId) => new Promise<void>(
          (resolve, reject) => {

            const socket = new WebSocket(
              `${WS_URL}/ws?matchId=demo&since=${initialSeq}`,
              { handshakeTimeout: 15000 }
            );

            sockets.push(socket);

            let lastSeq = initialSeq;

            socket.on("open", resolve);
            socket.on("error", reject);

            socket.on("message", (raw) => {
              const event: BallEvent =
                JSON.parse(raw.toString());

              if (event.type !== "ball") return;

              if (event.seq <= lastSeq) return;

              if (event.seq !== lastSeq + 1) {
                gaps.push(
                  `Client ${clientId}: expected ` +
                  `${lastSeq + 1}, received ${event.seq}`
                );
              }

              lastSeq = event.seq;

              if (!received.has(event.seq)) {
                received.set(event.seq, new Map());
              }

              received.get(event.seq)!.set(
                clientId,
                now()
              );

              if (
                typeof event.broadcastAt === "number"
              ) {
                broadcastTimes.set(
                  event.seq,
                  event.broadcastAt
                );
              }
            });
          }
        )
      )
    );

    console.log(
      `All ${CLIENT_COUNT} clients connected!`
    );

    const startSeq = await getLastSeq();

    console.log(
      `Testing balls ${startSeq + 1} to ` +
      `${startSeq + BALL_COUNT}`
    );

    const startedAt = now();

    let successful = 0;
    let maximumLatency = 0;

    for (
      let seq = startSeq + 1;
      seq <= startSeq + BALL_COUNT;
      seq++
    ) {
      while (
        (received.get(seq)?.size || 0) < CLIENT_COUNT
      ) {
        if (now() - startedAt > 90000) {
          throw new Error(
            `Timeout: Ball ${seq} reached only ` +
            `${received.get(seq)?.size || 0} clients`
          );
        }

        await new Promise(
          resolve => setTimeout(resolve, 50)
        );
      }

      const arrivals = [
        ...received.get(seq)!.values()
      ];

      const broadcastAt = broadcastTimes.get(seq);

      if (broadcastAt === undefined) {
        throw new Error(
          `Missing broadcast timestamp for ball ${seq}`
        );
      }

      const spread =
        Math.max(...arrivals) - Math.min(...arrivals);

      const latency =
        Math.max(...arrivals) +
        clock.offset -
        broadcastAt;

      const upperBound =
        latency + clock.uncertainty;

      const passed =
        Number.isFinite(upperBound) &&
        upperBound >= 0 &&
        upperBound < 1000 &&
        spread < 1000;

      if (passed) successful++;

      maximumLatency = Math.max(
        maximumLatency,
        upperBound
      );

      console.log(
        `Ball #${seq} | ` +
        `${arrivals.length}/${CLIENT_COUNT} clients | ` +
        `Spread: ${spread.toFixed(1)}ms | ` +
        `Latency estimate: ${latency.toFixed(1)}ms | ` +
        `Upper bound: ${upperBound.toFixed(1)}ms | ` +
        `${passed ? "PASS" : "FAIL"}`
      );
    }

    console.log("\n===== TEST RESULTS =====");
    console.log(`Clients: ${CLIENT_COUNT}`);
    console.log(`Balls tested: ${BALL_COUNT}`);

    console.log(
      `Deliveries received: ${CLIENT_COUNT * BALL_COUNT}`
    );

    console.log(`Sequence gaps: ${gaps.length}`);

    console.log(
      `Maximum latency upper bound: ` +
      `${maximumLatency.toFixed(1)}ms`
    );

    console.log(
      `Balls passing latency target: ${successful}/${BALL_COUNT}`
    );

    if (
      successful === BALL_COUNT &&
      gaps.length === 0
    ) {
      console.log("50-client fan-out test PASSED!");

    } else {
      console.log("50-client fan-out test FAILED");

      gaps.forEach(gap => console.error(gap));

      process.exitCode = 1;
    }

  } catch (error) {
    console.error("Fan-out test failed:", error);
    process.exitCode = 1;

  } finally {
    sockets.forEach(socket => socket.close());
  }
}

void testFanout();