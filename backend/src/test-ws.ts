import WebSocket from "ws";

const since = Number(process.argv[2] || 0);

const socket = new WebSocket(
    `ws://localhost:8080/ws?matchId=demo&since=${since}`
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
});

socket.on("close", () => {
    console.log(`Disconnected. Last sequence: ${lastSeq}`);
});