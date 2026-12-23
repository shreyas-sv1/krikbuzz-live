import { useState } from "react";
import type { FormEvent } from "react";

interface AskPanelProps {
  onAsk: (question: string) => Promise<string>;
}

const suggestions = [
  "Who is the top scorer?",
  "What is the current score?",
  "What is the run rate?",
  "How many boundaries?"
];

export default function AskPanel({
  onAsk
}: AskPanelProps) {

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (question.trim().length < 2 || loading) {
      return;
    }

    setLoading(true);
    setError("");
    setAnswer("");

    try {
      const response = await onAsk(question.trim());

      setAnswer(response);

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to get an answer. Please try again."
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      className="panel ask-panel"
      aria-labelledby="ask-heading"
    >
      <div className="ask-header">
        <h2 id="ask-heading">✦ Ask the Match</h2>
        <span className="ai-badge">AI Powered</span>
      </div>

      <p className="muted">
        Ask questions about live scores, players
        and match statistics.
      </p>

      <div className="ask-suggestions">
        {suggestions.map((item) => (
          <button
            key={item}
            type="button"
            disabled={loading}
            onClick={() => setQuestion(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <form
        className="ask-form"
        onSubmit={handleSubmit}
        aria-busy={loading}
      >
        <input
          aria-label="Ask a cricket match question"
          placeholder="Ask anything about this match..."
          value={question}
          maxLength={300}
          disabled={loading}
          onChange={(event) =>
            setQuestion(event.target.value)
          }
          required
        />

        <button
          type="submit"
          disabled={
            loading || question.trim().length < 2
          }
        >
          {loading ? "Thinking..." : "Ask AI"}
        </button>
      </form>

      <div aria-live="polite">
        {loading && (
          <p className="muted">
            Analysing live match data...
          </p>
        )}

        {answer && (
          <div className="ask-answer">
            <strong>AI Answer</strong>
            <p>{answer}</p>
          </div>
        )}
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}