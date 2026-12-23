import { playAndStoreBall } from "./services/matchService";
import { pool } from "./config/db";

async function testBall() {
  const ball = await playAndStoreBall("demo");

  console.log("Ball generated and stored successfully!");
  console.log(JSON.stringify(ball, null, 2));
}

testBall()
  .catch((error) => {
    console.error("Ball generation failed:", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());