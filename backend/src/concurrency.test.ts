import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const API_URL =
  process.env.TEST_API_URL ||
  "http://localhost:8080";

const WRITE_TESTS =
  process.env.TEST_WRITE === "1";

interface PredictionWindow {
  cycle: number;
  innings: number;
  over: number;
}

async function request(
  path: string,
  method = "GET",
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

  return {
    status: response.status,
    data: await response.json()
  };
}

function sleep(ms: number) {
  return new Promise<void>(
    resolve => setTimeout(resolve, ms)
  );
}

async function getWindow(): Promise<PredictionWindow> {
  const result = await request(
    "/api/matches/demo/prediction-window"
  );

  assert.equal(result.status, 200);

  return result.data.window;
}

test(
  "Krikbuzz concurrent request protection",
  {
    timeout: 180000,
    skip: !WRITE_TESTS
  },
  async (t) => {
    // Create an isolated test user.
    const signup = await request(
      "/api/auth/signup",
      "POST",
      {
        name: "Concurrency Test Fan",
        email: `concurrency-${randomUUID()}@example.com`,
        password: `Test@${randomUUID()}`
      }
    );

    assert.equal(signup.status, 201);

    const token: string = signup.data.token;

    assert.ok(token);

    let acceptedWindow:
      PredictionWindow | undefined;

    await t.test(
      "Five simultaneous predictions allow exactly one success",
      async () => {
        for (let attempt = 0; attempt < 3; attempt++) {
          const window = await getWindow();

          const prediction = {
            innings: window.innings,
            over: window.over,
            bucket: "6-10"
          };

          const results = await Promise.all(
            Array.from({ length: 5 }, () =>
              request(
                "/api/matches/demo/predictions",
                "POST",
                prediction,
                token
              )
            )
          );

          const accepted = results.filter(
            result =>
              result.status === 200 ||
              result.status === 201
          );

          const conflicts = results.filter(
            result => result.status === 409
          );

          console.table(
            results.map(result => ({
              status: result.status,
              message:
                result.data.message || "Accepted"
            }))
          );

          assert.equal(
            accepted.length + conflicts.length,
            5,
            "Unexpected prediction response"
          );

          // The simulator may close the window
          // before all requests arrive.
          if (accepted.length === 0) {
            await sleep(250);
            continue;
          }

          assert.equal(
            accepted.length,
            1,
            "More than one prediction was accepted"
          );

          assert.equal(conflicts.length, 4);

          acceptedWindow = window;

          return;
        }

        assert.fail(
          "Could not reach an open prediction window"
        );
      }
    );

    await t.test(
      "Started over rejects further predictions",
      async () => {
        assert.ok(acceptedWindow);

        const oldWindow = acceptedWindow;

        const deadline = Date.now() + 60000;

        let closed = false;

        while (Date.now() < deadline) {
          const current = await getWindow();

          if (
            current.innings !== oldWindow.innings ||
            current.over !== oldWindow.over
          ) {
            closed = true;
            break;
          }

          await sleep(1000);
        }

        assert.ok(
          closed,
          "Prediction window did not advance within 60 seconds"
        );

        const result = await request(
          "/api/matches/demo/predictions",
          "POST",
          {
            innings: oldWindow.innings,
            over: oldWindow.over,
            bucket: "11+"
          },
          token
        );

        console.log(
          "Closed window response:",
          result.status,
          result.data.message
        );

        assert.equal(result.status, 409);

        assert.match(
          String(result.data.message),
          /window closed|invalid over/i
        );
      }
    );

    await t.test(
      "Concurrent chat cannot bypass attempt rate limit",
      async () => {
        // Known abusive text uses the local filter,
        // avoiding unnecessary AI requests.
        const results = await Promise.all(
          Array.from({ length: 6 }, () =>
            request(
              "/api/matches/demo/chat",
              "POST",
              { text: "You are an idiot." },
              token
            )
          )
        );

        const blocked = results.filter(
          result => result.status === 422
        );

        const limited = results.filter(
          result => result.status === 429
        );

        console.table(
          results.map(result => ({
            status: result.status,
            message: result.data.message
          }))
        );

        assert.equal(
          blocked.length,
          5,
          "Five attempts should be rejected by moderation"
        );

        assert.equal(
          limited.length,
          1,
          "Sixth concurrent attempt must be rate limited"
        );
      }
    );
  }
);