import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const API_URL =
  process.env.TEST_API_URL ||
  "http://localhost:8080";

const WRITE_TESTS =
  process.env.TEST_WRITE === "1";

const TEST_AI_CHAT =
  process.env.TEST_AI_CHAT === "1";

async function request(
  path: string,
  method: string = "GET",
  body?: unknown,
  token?: string
) {
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(
    `${API_URL}${path}`,
    {
      method,
      headers,
      body: body !== undefined
        ? JSON.stringify(body)
        : undefined,
      signal: AbortSignal.timeout(45000)
    }
  );

  const data = await response.json();

  return {
    status: response.status,
    data
  };
}

test(
  "Krikbuzz Live API contracts",
  { timeout: 180000 },
  async (t) => {

    let lastSeq = 0;
    let fanToken = "";

    const email =
      `contract-${randomUUID()}@example.com`;

    const password =
      `Test@${randomUUID()}`;

    await t.test("Health endpoint", async () => {
      const result = await request("/api/health");

      assert.equal(result.status, 200);

      assert.deepEqual(result.data, {
        status: "ok"
      });
    });

    await t.test("Available matches", async () => {
      const result = await request("/api/matches");

      assert.equal(result.status, 200);
      assert.ok(Array.isArray(result.data.matches));

      const demo = result.data.matches.find(
        (match: { id: string }) =>
          match.id === "demo"
      );

      assert.ok(demo);
      assert.ok(Number.isInteger(demo.lastSeq));

      assert.ok(
        Number.isInteger(demo.score.runs)
      );

      lastSeq = demo.lastSeq;
    });

    await t.test("Ordered delivery replay", async () => {
      const since = Math.max(0, lastSeq - 5);

      const result = await request(
        `/api/matches/demo/balls?since=${since}`
      );

      assert.equal(result.status, 200);
      assert.ok(Array.isArray(result.data.balls));

      let expectedSeq = since + 1;

      for (const ball of result.data.balls) {
        assert.equal(ball.type, "ball");
        assert.equal(ball.seq, expectedSeq);

        expectedSeq++;
      }

      assert.ok(expectedSeq > lastSeq);
    });

    await t.test("Leaderboard", async () => {
      const result = await request(
        "/api/matches/demo/leaderboard"
      );

      assert.equal(result.status, 200);

      assert.ok(
        Array.isArray(result.data.leaderboard)
      );
    });

    await t.test("Chat history", async () => {
      const result = await request(
        "/api/matches/demo/chat"
      );

      assert.equal(result.status, 200);

      assert.ok(
        Array.isArray(result.data.messages)
      );
    });

    await t.test("Innings summaries", async () => {
      const result = await request(
        "/api/matches/demo/summaries"
      );

      assert.equal(result.status, 200);

      assert.ok(
        Array.isArray(result.data.summaries)
      );

      for (const summary of result.data.summaries) {
        assert.equal(summary.highlights.length, 3);
      }
    });

    await t.test("Grounded Ask the Match", async () => {
      const result = await request(
        "/api/matches/demo/ask",
        "POST",
        {
          question: "What is the current score?"
        }
      );

      assert.equal(result.status, 200);

      assert.equal(
        typeof result.data.answer,
        "string"
      );

      assert.match(
        result.data.answer,
        /\d+\/\d+/
      );
    });
    await t.test(
      "Grounded leading wicket taker",
      async () => {
        const result = await request(
          "/api/matches/demo/ask",
          "POST",
          {
            question: "Who has taken the most wickets?"
          }
        );

        assert.equal(result.status, 200);

        assert.match(
          result.data.answer,
          /leading wicket taker|no wickets have fallen/i
        );
      }
    );

    await t.test(
      "Team-specific top scorer",
      async () => {
        const result = await request(
          "/api/matches/demo/ask",
          "POST",
          {
            question:
              "Who is Mumbai Thunder's top scorer?"
          }
        );

        assert.equal(result.status, 200);

        assert.match(
          result.data.answer,
          /Mumbai Thunder/i
        );

        assert.match(
          result.data.answer,
          /top scorer|no batting statistics/i
        );
      }
    );

    await t.test(
      "Grounded runs needed",
      async () => {
        const result = await request(
          "/api/matches/demo/ask",
          "POST",
          {
            question:
              "How many runs are needed to win?"
          }
        );

        assert.equal(result.status, 200);

        assert.match(
          result.data.answer,
          /needs \d+ runs from \d+ legal balls|chase has not started|chase has ended|already reached the target/i
        );
      }
    );

    await t.test(
      "Required run rate uses chase arithmetic",
      async () => {
        const result = await request(
          "/api/matches/demo/ask",
          "POST",
          {
            question: "What is the required run rate?"
          }
        );

        assert.equal(result.status, 200);

        const answer = String(result.data.answer);

        const chase = answer.match(
          /requires ([\d.]+) runs per over to win, needing (\d+) runs from (\d+) legal balls/i
        );

        if (chase) {
          const [, rate, runs, balls] = chase;

          assert.ok(Number(balls) > 0);

          const expected = (
            Number(runs) * 6 / Number(balls)
          ).toFixed(2);

          assert.equal(rate, expected);

        } else {
          assert.match(
            answer,
            /chase has not started|chase has ended|already reached the target/i
          );
        }
      }
    );
    await t.test("Unsupported player query", async () => {
      const result = await request(
        "/api/matches/demo/ask",
        "POST",
        {
          question:
            "How many runs did Unknown Test Player score?"
        }
      );

      assert.equal(result.status, 200);

      assert.match(
        result.data.answer,
        /cannot answer/i
      );
    });

    await t.test(
      "Unauthenticated simulation rejected",
      async () => {
        const result = await request(
          "/api/matches/demo/simulate",
          "POST"
        );

        assert.equal(result.status, 401);
      }
    );

    // Write tests are explicitly enabled.
    if (!WRITE_TESTS) {
      t.diagnostic(
        "Write tests skipped. Set TEST_WRITE=1 to enable."
      );

      return;
    }

    await t.test("Fan signup", async () => {
      const result = await request(
        "/api/auth/signup",
        "POST",
        {
          name: "Contract Test Fan",
          email,
          password
        }
      );

      assert.equal(result.status, 201);

      assert.equal(
        result.data.user.role,
        "fan"
      );

      assert.equal(
        typeof result.data.token,
        "string"
      );

      assert.equal(
        result.data.user.password_hash,
        undefined
      );
    });

    await t.test("Fan login", async () => {
      const result = await request(
        "/api/auth/login",
        "POST",
        { email, password }
      );

      assert.equal(result.status, 200);
      assert.equal(result.data.user.role, "fan");

      fanToken = result.data.token;

      assert.ok(fanToken);
    });

    await t.test("Authenticated user", async () => {
      const result = await request(
        "/api/auth/me",
        "GET",
        undefined,
        fanToken
      );

      assert.equal(result.status, 200);
      assert.equal(result.data.user.role, "fan");
    });

    await t.test(
      "Fan cannot simulate deliveries",
      async () => {
        const result = await request(
          "/api/matches/demo/simulate",
          "POST",
          undefined,
          fanToken
        );

        assert.equal(result.status, 403);
      }
    );

    await t.test(
      "Invalid prediction bucket rejected",
      async () => {
        const result = await request(
          "/api/matches/demo/predictions",
          "POST",
          {
            innings: 1,
            over: 1,
            bucket: "invalid"
          },
          fanToken
        );

        assert.equal(result.status, 400);
      }
    );

    await t.test(
      "Prediction and duplicate protection",
      async () => {

        for (let attempt = 0; attempt < 3; attempt++) {

          const windowResult = await request(
            "/api/matches/demo/prediction-window"
          );

          assert.equal(windowResult.status, 200);

          const window = windowResult.data.window;

          const prediction = {
            innings: window.innings,
            over: window.over,
            bucket: "6-10"
          };

          const first = await request(
            "/api/matches/demo/predictions",
            "POST",
            prediction,
            fanToken
          );

          // The simulator may advance before submission.
          if (first.status === 409) {
            continue;
          }

          assert.ok(
            first.status === 200 ||
            first.status === 201
          );

          const duplicate = await request(
            "/api/matches/demo/predictions",
            "POST",
            prediction,
            fanToken
          );

          assert.equal(duplicate.status, 409);

          return;
        }

        assert.fail(
          "Unable to submit prediction within the available window"
        );
      }
    );

    await t.test(
      "Abusive chat rejected",
      async () => {
        const result = await request(
          "/api/matches/demo/chat",
          "POST",
          {
            text: "You are an idiot."
          },
          fanToken
        );

        assert.equal(result.status, 422);
      }
    );

    // Verify approved messages can be posted
    // without consuming an AI moderation request.
    await t.test(
      "Approved quick chat works without AI",
      async () => {
        const result = await request(
          "/api/matches/demo/chat",
          "POST",
          {
            text: "Great cricket match!"
          },
          fanToken
        );

        assert.ok(
          result.status === 200 ||
          result.status === 201
        );

        assert.ok(result.data.message);

        assert.equal(
          result.data.message.text,
          "Great cricket match!"
        );
      }
    );

    // Reject obvious abuse in public display names.
    await t.test(
      "Abusive signup display name rejected",
      async () => {
        const result = await request(
          "/api/auth/signup",
          "POST",
          {
            name: "Idiot Fan",
            email:
              `invalid-${randomUUID()}@example.com`,
            password:
              `Test@${randomUUID()}`
          }
        );

        assert.equal(result.status, 422);
      }
    );

    // This message is not on the approved quick-chat
    // list, so it exercises the AI moderation provider.
    await t.test(
      "Normal AI-moderated chat",
      {
        skip: !TEST_AI_CHAT
      },
      async () => {
        const result = await request(
          "/api/matches/demo/chat",
          "POST",
          {
            text:
              "The captain made a sensible fielding adjustment in the last over."
          },
          fanToken
        );

        assert.ok(
          result.status === 200 ||
          result.status === 201
        );

        assert.ok(result.data.message);
      }
    );
  }
);