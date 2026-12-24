import WebSocket from "ws";

const CLIENT_COUNT = 50;
const BALL_COUNT = 10;

const API_URL =
  process.env.TEST_API_URL || "http://localhost:8080";

const WS_URL = API_URL.replace(/^http/, "ws");

interface BallEvent {
  type: string;
  seq: number;
  createdAt: string;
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

  const sourceTimes = new Map<number, number>();

  try {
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
                console.error(
                  `Client ${clientId}: sequence gap`
                );
              }

              lastSeq = event.seq;

              if (!received.has(event.seq)) {
                received.set(event.seq, new Map());
              }

              received.get(event.seq)!.set(
                clientId,
                Date.now()
              );

              sourceTimes.set(
                event.seq,
                new Date(event.createdAt).getTime()
              );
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
      `Testing balls ${startSeq + 1} to ${startSeq + BALL_COUNT}`
    );

    const startedAt = Date.now();

    let successful = 0;

    for (
      let seq = startSeq + 1;
      seq <= startSeq + BALL_COUNT;
      seq++
    ) {
      while (
        (received.get(seq)?.size || 0) < CLIENT_COUNT
      ) {
        if (Date.now() - startedAt > 90000) {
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

      const spread =
        Math.max(...arrivals) - Math.min(...arrivals);

      const latency =
        Math.max(...arrivals) - sourceTimes.get(seq)!;

      const passed =
        Number.isFinite(latency) &&
        latency >= 0 &&
        latency < 1000 &&
        spread < 1000;

      if (passed) successful++;

      console.log(
        `Ball #${seq} | ` +
        `${arrivals.length}/${CLIENT_COUNT} clients | ` +
        `Spread: ${spread}ms | ` +
        `Latency: ${latency}ms | ` +
        `${passed ? "PASS" : "FAIL"}`
      );
    }

    console.log("\n===== TEST RESULTS =====");
    console.log(`Clients: ${CLIENT_COUNT}`);
    console.log(`Balls tested: ${BALL_COUNT}`);
    console.log(
      `Deliveries received: ${CLIENT_COUNT * BALL_COUNT}`
    );
    console.log(
      `Balls passing latency target: ${successful}/${BALL_COUNT}`
    );

    if (successful === BALL_COUNT) {
      console.log("50-client fan-out test PASSED!");
    } else {
      console.log("50-client fan-out test FAILED");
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