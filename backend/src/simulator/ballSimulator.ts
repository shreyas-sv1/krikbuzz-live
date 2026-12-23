import { playAndStoreBall } from "../services/matchService";
import {
    broadcastBall,
    broadcastMatchEvent
} from "../websocket/hub";

import { getLeaderboard } from "../services/predictionService";

import {
    generateInningsSummary
} from "../services/summaryService";
let running = false;
let queue: Promise<void> = Promise.resolve();

// Generate, persist and broadcast one delivery
export function simulateBall(matchId: string = "demo") {
    const job = queue.then(async () => {
        const ball = await playAndStoreBall(matchId);

        broadcastBall(ball);
        if (ball.score.inningsEnded) {
            void generateInningsSummary(
                ball.matchId,
                ball.cycle,
                ball.innings,
                ball.seq
            ).catch((error) => {
                console.error(
                    "AI innings summary failed:",
                    error
                );
            });
        }
        const overCompleted =
            ball.isLegal &&
            ball.score.legalBalls % 6 === 0;

        if (overCompleted || ball.score.inningsEnded) {
            void getLeaderboard(ball.matchId)
                .then((leaderboard) => {
                    broadcastMatchEvent(ball.matchId, {
                        type: "leaderboard",
                        matchId: ball.matchId,
                        asOfSeq: ball.seq,
                        leaderboard
                    });
                })
                .catch((error) => {
                    console.error("Leaderboard broadcast failed:", error);
                });
        }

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