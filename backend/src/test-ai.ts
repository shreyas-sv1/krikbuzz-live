import { askAI } from "./services/aiService";

async function testAI() {
  try {
    const answer = await askAI(
      "You are a cricket commentator. Only use the provided facts.",
      "Rohan Sharma scored 4 runs against Harish Yadav. Generate one short commentary line."
    );

    console.log("AI connected successfully!");
    console.log("AI commentary:", answer);

  } catch (error) {
    console.error("AI connection failed:", error);
    process.exitCode = 1;
  }
}

void testAI();