import WebSocket from "ws";

const CLIENT_COUNT = 5;
const BALL_COUNT = 5;

async function testFanout() {
  const response = await fetch(
    "http://localhost:8080/api/matches"
  );

  const data = await response.json();
  const since = data.matches.find(
    (match: { id: string }) => match.id === "demo"
  ).lastSeq;

  const sockets: WebSocket[] = [];

  try {
    const tests = Array.from(
      { length: CLIENT_COUNT },
      (_, index) => new Promise<void>((resolve, reject) => {

        const socket = new WebSocket(
          `ws://localhost:8080/ws?matchId=demo&since=${since}`
        );

        sockets.push(socket);

        let lastSeq = since;
        let received = 0;

        const timer = setTimeout(() => {
          reject(new Error(`Client ${index + 1} timed out`));
          socket.close();
        }, 30000);

        socket.on("message", (data) => {
          const ball = JSON.parse(data.toString());

          if (ball.type !== "ball") return;

          if (ball.seq !== lastSeq + 1) {
            clearTimeout(timer);
            reject(new Error("Sequence gap detected"));
            return;
          }

          lastSeq = ball.seq;
          received++;

          console.log(
            `Client ${index + 1} received ball #${ball.seq}`
          );

          if (received === BALL_COUNT) {
            clearTimeout(timer);
            resolve();
            socket.close();
          }
        });

        socket.on("error", reject);

        socket.on("close", () => {
          clearTimeout(timer);

          if (received < BALL_COUNT) {
            reject(new Error("Connection closed early"));
          }
        });
      })
    );

    await Promise.all(tests);

    console.log("ALL 5 CLIENTS PASSED!");
    console.log("No missing or duplicate deliveries.");

  } finally {
    sockets.forEach((socket) => socket.close());
  }
}

testFanout().catch((error) => {
  console.error("Fan-out test failed:", error);
  process.exitCode = 1;
});