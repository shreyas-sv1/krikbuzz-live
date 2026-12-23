import { playAndStoreBall } from "../services/matchService";
import { broadcastBall } from "../websocket/hub";

let running = false;
let queue: Promise<void> = Promise.resolve();

// Generate, persist and broadcast one delivery
export function simulateBall(matchId: string = "demo") {
  const job = queue.then(async () => {
    const ball = await playAndStoreBall(matchId);

    broadcastBall(ball);

    console.log(
      `Ball #${ball.seq} | ` +
      `Score: ${ball.score.runs}/${ball.score.wickets} | ` +
      `Overs: ${ball.score.overs}`
    );

    return ball;
  });

  queue = job.then(
    () => undefined,
    () => undefined
  );

  return job;
}

// Continuous demo match
export function startSimulator() {
  if (running) return;

  running = true;

  console.log("Ball simulator started");

  async function tick() {
    const startedAt = Date.now();

    try {
      await simulateBall("demo");
    } catch (error) {
      console.error("Simulation error:", error);
    }

    const elapsed = Date.now() - startedAt;

    if (running) {
      setTimeout(tick, Math.max(0, 2500 - elapsed));
    }
  }

  void tick();
}