import dotenv from "dotenv";

dotenv.config();

export async function askAI(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  const baseUrl = process.env.AI_BASE_URL;
  const model = process.env.AI_MODEL;

  if (!apiKey || !baseUrl || !model) {
    throw new Error("AI configuration is missing");
  }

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