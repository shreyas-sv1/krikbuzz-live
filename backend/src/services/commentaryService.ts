import { askAI } from "./aiService";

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

export async function generateCommentary(
  balls: CommentaryBall[]
): Promise<CommentaryResult[]> {

  if (balls.length === 0) {
    return [];
  }

  const systemPrompt = `
You are a professional cricket commentator.

Generate one short commentary line for each delivery.

Rules:
- Use only the supplied delivery data.
- Never invent players, scores, statistics or events.
- Do not invent shot types or dismissal methods.
- Keep each commentary under 25 words.
- Preserve each delivery's sequence number.
- Return only valid JSON without markdown.

Expected JSON format:
{
  "commentaries": [
    {
      "seq": 1,
      "commentary": "A single run for Rohan Sharma."
    }
  ]
}
`;

  const response = await askAI(
    systemPrompt,
    JSON.stringify(balls),
    "commentary"
  );

  const cleaned = response
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const parsed = JSON.parse(cleaned);

  if (!Array.isArray(parsed.commentaries)) {
    throw new Error("Invalid commentary response");
  }

  const results: CommentaryResult[] = [];
  const validSequences = new Set(
    balls.map(ball => ball.seq)
  );

  for (const item of parsed.commentaries) {
    if (
      validSequences.has(item.seq) &&
      typeof item.commentary === "string" &&
      item.commentary.trim().length > 0 &&
      item.commentary.length <= 250
    ) {
      results.push({
        seq: item.seq,
        commentary: item.commentary
          .replace(/\s+/g, " ")
          .trim()
      });

      validSequences.delete(item.seq);
    }
  }

  if (validSequences.size !== 0) {
    throw new Error("Incomplete AI commentary response");
  }

  return results;
}