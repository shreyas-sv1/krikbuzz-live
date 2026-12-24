import {
  useEffect,
  useRef,
  useState
} from "react";

import type { FormEvent } from "react";

interface AskPanelProps {
  onAsk: (question: string) => Promise<string>;
}

interface SpeechResultEvent {
  resultIndex: number;

  results: ArrayLike<
    ArrayLike<{
      transcript: string;
    }>
  >;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;

  onresult:
    | ((event: SpeechResultEvent) => void)
    | null;

  onerror:
    | ((event: { error: string }) => void)
    | null;

  onend: (() => void) | null;

  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor =
  new () => SpeechRecognitionInstance;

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
  const [listening, setListening] = useState(false);

  const recognitionRef =
    useRef<SpeechRecognitionInstance | null>(null);

  const speechWindow = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;

    webkitSpeechRecognition?:
      SpeechRecognitionConstructor;
  };

  const SpeechRecognition =
    speechWindow.SpeechRecognition ||
    speechWindow.webkitSpeechRecognition;

  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current;

      if (recognition) {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;

        recognition.abort();

        recognitionRef.current = null;
      }
    };
  }, []);

  function handleVoiceInput() {
    if (!SpeechRecognition) {
      setError(
        "Voice input is not supported in this browser."
      );

      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    setError("");

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognitionRef.current = recognition;

    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) {
        return;
      }

      const transcript =
        event.results[event.resultIndex]?.[0]
          ?.transcript || "";

      setQuestion(
        transcript.trim().slice(0, 300)
      );
    };

    // Detailed speech recognition error handling
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) {
        return;
      }

      setListening(false);
      recognitionRef.current = null;

      console.error(
        "Speech recognition error:",
        event.error
      );

      const errors: Record<string, string> = {
        "not-allowed":
          "Microphone permission denied.",

        "no-speech":
          "No speech detected. Please speak again.",

        "audio-capture":
          "Microphone not available.",

        "network":
          "Speech recognition service network error.",

        "service-not-allowed":
          "Speech recognition service unavailable.",

        "language-not-supported":
          "Speech recognition language is not supported.",

        "aborted":
          "Voice recognition cancelled."
      };

      setError(
        errors[event.error] ||
        `Voice recognition failed: ${event.error}`
      );
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        setListening(false);
        recognitionRef.current = null;
      }
    };

    try {
      setListening(true);
      recognition.start();

    } catch (error) {
      recognitionRef.current = null;
      setListening(false);

      console.error(
        "Unable to start speech recognition:",
        error
      );

      setError(
        "Unable to start voice recognition."
      );
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      question.trim().length < 2 ||
      loading ||
      listening
    ) {
      return;
    }

    setLoading(true);
    setError("");
    setAnswer("");

    try {
      const response = await onAsk(
        question.trim()
      );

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
        <h2 id="ask-heading">
          ✦ Ask the Match
        </h2>

        <span className="ai-badge">
          AI Powered
        </span>
      </div>

      <p className="muted">
        Type or speak a question about live
        cricket statistics.
      </p>

      <div className="ask-suggestions">
        {suggestions.map((item) => (
          <button
            key={item}
            type="button"
            disabled={loading || listening}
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
          disabled={loading || listening}
          onChange={(event) =>
            setQuestion(event.target.value)
          }
          required
        />

        {SpeechRecognition && (
          <button
            className={
              `voice-button ${
                listening ? "listening" : ""
              }`
            }
            type="button"
            aria-label={
              listening
                ? "Stop voice input"
                : "Start voice input"
            }
            aria-pressed={listening}
            disabled={loading}
            onClick={handleVoiceInput}
          >
            {listening ? "■ Stop" : "🎙"}
          </button>
        )}

        <button
          type="submit"
          disabled={
            loading ||
            listening ||
            question.trim().length < 2
          }
        >
          {loading ? "Thinking..." : "Ask AI"}
        </button>
      </form>

      <div aria-live="polite">
        {listening && (
          <p className="voice-status">
            Listening... Speak your cricket question.
          </p>
        )}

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