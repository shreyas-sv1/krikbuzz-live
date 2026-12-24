import dotenv from "dotenv";
import {
  reserveAIRequest,
  type AIPurpose
} from "./aiBudget";

dotenv.config();

let providerBlockedUntil = 0;

export async function askAI(
  systemPrompt: string,
  userPrompt: string,
  purpose: AIPurpose = "interactive"
): Promise<string> {

  const apiKey = process.env.AI_API_KEY;
  const baseUrl = process.env.AI_BASE_URL;
  const model = process.env.AI_MODEL;

  if (!apiKey || !baseUrl || !model) {
    throw new Error("AI configuration is missing");
  }

  if (Date.now() < providerBlockedUntil) {
    throw new Error("AI provider is temporarily rate limited");
  }

  // Reserve one request from the persistent budget
  await reserveAIRequest(purpose);

  const response = await fetch(
    `${baseUrl.replace(/\/+$/, "")}/chat/completions`,
    {
      method: "POST",

      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        model,

        messages: [
          {
            role: "system",
            content: systemPrompt
          },
          {
            role: "user",
            content: userPrompt
          }
        ],

        temperature: 0.2,
        reasoning_effort: "low",
        max_completion_tokens: 1500
      }),

      signal: AbortSignal.timeout(30000)
    }
  );

  if (response.status === 429) {
    const retryAfter =
      response.headers.get("retry-after");

    let delay = 60000;

    if (retryAfter) {
      const seconds = Number(retryAfter);

      if (Number.isFinite(seconds)) {
        delay = Math.max(60000, seconds * 1000);

      } else {
        const retryDate = Date.parse(retryAfter);

        if (Number.isFinite(retryDate)) {
          delay = Math.max(
            60000,
            retryDate - Date.now()
          );
        }
      }
    }

    providerBlockedUntil = Date.now() + delay;

    throw new Error(
      "AI provider rate limit reached. Waiting before retry."
    );
  }

  if (!response.ok) {
    throw new Error(
      `AI request failed: HTTP ${response.status}`
    );
  }

  const data = await response.json();

  const answer =
    data.choices?.[0]?.message?.content;

  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("AI returned an empty response");
  }

  return answer.trim();
}