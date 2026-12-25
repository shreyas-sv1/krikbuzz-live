

export interface CommentaryBall {
  seq: number;
  innings: number;
  over: number;
  batter: string;
  bowler: string;
  batterRuns: number;
  extras: number;
  extrasType: string | null;
  totalRuns: number;
  isWicket: boolean;
  isLegal: boolean;
}

export interface CommentaryResult {
  seq: number;
  commentary: string;
}

const numberWords: Record<number, string> = {
  0: "zero",
  1: "one",
  2: "two",
  3: "three",
  4: "four",
  5: "five",
  6: "six",
  7: "seven"
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.!?,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function runPhrases(runs: number): string[] {
  const unit = runs === 1 ? "run" : "runs";

  const phrases = [
    `${runs} ${unit}`
  ];

  if (numberWords[runs]) {
    phrases.push(
      `${numberWords[runs]} ${unit}`
    );
  }

  if (runs === 1) {
    phrases.push("a single");
  }

  return phrases;
}

// Validate commentary against factual wording
// supported by the actual delivery.
export function isGroundedCommentary(
  ball: CommentaryBall,
  commentary: string
): boolean {
  if (
    !commentary.trim() ||
    commentary.length > 250 ||
    commentary.trim().split(/\s+/).length > 25
  ) {
    return false;
  }

  const {
    batter,
    bowler,
    batterRuns,
    extras,
    extrasType,
    totalRuns,
    isWicket
  } = ball;

  const allowed: string[] = [];

  if (isWicket) {
    allowed.push(
      `Wicket! ${batter} is out.`,
      `Wicket! ${bowler} dismisses ${batter}.`,
      `${bowler} dismisses ${batter}.`,
      `${batter} is dismissed.`,
      `${batter} is out.`,
      `${bowler} takes a wicket.`,
      `A wicket for ${bowler}.`,
      `${bowler} strikes as ${batter} departs.`
    );

  } else if (
    extrasType === "wide" ||
    extrasType === "no-ball"
  ) {
    const outcome =
      extrasType === "wide"
        ? "Wide"
        : "No-ball";

    allowed.push(
      `${outcome} from ${bowler}.`,
      `${outcome}!`,
      `${bowler} bowls a ${outcome}.`
    );

    for (const runs of runPhrases(totalRuns)) {
      allowed.push(
        `${outcome}! ${runs} added.`,
        `${outcome} from ${bowler}. ${runs} added.`,
        `${outcome}! ${runs} added to the total.`
      );
    }

  } else if (extras > 0) {
    for (const runs of runPhrases(totalRuns)) {
      allowed.push(
        `${runs} added to the total.`,
        `${runs} added, including extras.`
      );
    }

  } else if (batterRuns === 0) {
    allowed.push(
      `Dot ball from ${bowler} to ${batter}.`,
      `Dot ball to ${batter}.`,
      `Dot ball from ${bowler}.`,
      `No run for ${batter}.`,
      `No runs scored.`,
      `No run.`,
      `${bowler} concedes no runs.`,
      `A scoreless delivery from ${bowler}.`
    );

  } else {
    for (const runs of runPhrases(batterRuns)) {
      const lines = [
        `${batter} scores ${runs}.`,
        `${batter} adds ${runs}.`,
        `${runs} for ${batter}.`,
        `${runs} scored by ${batter}.`,
        `${bowler} concedes ${runs}.`,
        `${batter} scores ${runs} off ${bowler}.`,
        `${batter} adds ${runs} to the total.`
      ];

      allowed.push(...lines);

      const prefixes =
        batterRuns === 4
          ? ["Four!", "Boundary!"]
          : batterRuns === 6
            ? ["Six!", "Maximum!"]
            : [];

      for (const prefix of prefixes) {
        for (const line of lines) {
          allowed.push(`${prefix} ${line}`);
        }
      }
    }
  }

  const normalized = normalize(commentary);

  return allowed.some(
    line => normalize(line) === normalized
  );
}

function deliveryOutcome(
  ball: CommentaryBall
): string {
  if (ball.isWicket) return "WICKET";

  if (ball.extrasType === "wide") {
    return "WIDE";
  }

  if (ball.extrasType === "no-ball") {
    return "NO_BALL";
  }

  if (ball.extras > 0) return "EXTRAS";

  return "RUNS";
}

export async function generateCommentary(
  balls: CommentaryBall[]
): Promise<CommentaryResult[]> {
  if (balls.length === 0) {
    return [];
  }

  // Compact rows reduce repeated JSON property names
  // and eliminate irrelevant information.
  const deliveries = balls.map(ball => [
    ball.seq,
    ball.batter,
    ball.bowler,
    deliveryOutcome(ball),
    ball.batterRuns,
    ball.totalRuns
  ]);

  const systemPrompt = `
You are a cricket commentator.

Each input row contains:
[sequence, batter, bowler, outcome, batterRuns, totalRuns]

Generate one short factual commentary line per row.

Rules:
- Use the supplied names and delivery outcome only.
- Use simple factual sentences.
- Never invent scores, shot types, dismissal methods,
  fielders, records, or statistics.
- Preserve every sequence number.
- Return only JSON.
- Keep each line under 15 words.
- Use factual wording similar to these examples.

WICKET:
"Wicket! Rohan Sharma is out."
"Yash Thakur dismisses Rohan Sharma."

RUNS:
"No run for Rohan Sharma."
"Rohan Sharma adds a single."
"Two runs for Rohan Sharma."
"Rohan Sharma scores three runs."
"Four! Rohan Sharma scores four runs."
"Six! Rohan Sharma adds six runs."

WIDE:
"Wide from Yash Thakur. One run added."

NO_BALL:
"No-ball from Yash Thakur. One run added."

EXTRAS:
"One run added, including extras."

Return a compact JSON array:

[
  [1, "Rohan Sharma adds a single."],
  [2, "No run for Rohan Sharma."]
]
`;
  const { askAI } = await import("./aiService.js");

  const response = await askAI(
    systemPrompt,
    JSON.stringify(deliveries),
    "commentary"
  );

  const cleaned = response
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const parsed: unknown = JSON.parse(cleaned);

  if (!Array.isArray(parsed)) {
    throw new Error(
      "Invalid AI commentary response"
    );
  }

  const pending = new Map(
    balls.map(ball => [ball.seq, ball])
  );

  const results: CommentaryResult[] = [];

  for (const item of parsed) {
    if (
      !Array.isArray(item) ||
      item.length !== 2
    ) {
      continue;
    }

    const [seq, text] = item;

    if (
      typeof seq !== "number" ||
      !Number.isSafeInteger(seq) ||
      typeof text !== "string"
    ) {
      continue;
    }

    const ball = pending.get(seq);

    if (!ball) continue;

    const commentary = text
      .replace(/\s+/g, " ")
      .trim();

    if (!isGroundedCommentary(ball, commentary)) {
      continue;
    }

    results.push({
      seq,
      commentary
    });

    // Prevent duplicate sequence results.
    pending.delete(seq);
  }

  if (results.length === 0) {
    throw new Error(
      "No valid grounded AI commentary generated"
    );
  }

  if (pending.size > 0) {
    console.warn(
      `AI commentary: ${results.length}/${balls.length} ` +
      `lines accepted; ${pending.size} missing or rejected`
    );
  }

  // Keep valid commentary even when some lines fail.
  // Rejected deliveries retain instant commentary.
  return results.sort((a, b) => a.seq - b.seq);
}