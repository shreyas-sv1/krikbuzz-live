import { useState } from "react";
import type { FormEvent } from "react";

import { apiFetch } from "../services/api";
import type { ChatMessage } from "../types";

const quickMessages = [
  "Great cricket match!",
  "Well played!",
  "Great shot!",
  "Come on Bengaluru Strikers!",
  "Come on Mumbai Thunder!"
];
interface Props {
  matchId: string;
  messages: ChatMessage[];
  token: string | null;
  onRequireAuth: () => void;
}

export default function ChatPanel({
  matchId,
  messages,
  token,
  onRequireAuth
}: Props) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage(event: FormEvent) {
    event.preventDefault();

    if (!token) {
      onRequireAuth();
      return;
    }

    if (!text.trim() || loading) return;

    setLoading(true);
    setError("");

    try {
      await apiFetch(
        `/api/matches/${matchId}/chat`,
        {
          method: "POST",
          body: JSON.stringify({
            text: text.trim()
          })
        },
        token
      );

      setText("");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to send message"
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel chat-panel">
      <div className="section-heading">
        <h2>Fan chat</h2>
        <span className="live-indicator">Live</span>
      </div>

      <div className="chat-messages" role="log">
        {messages.length === 0 && (
          <p className="empty-state">
            Start the conversation!
          </p>
        )}

        {messages.map((message) => (
          <article className="chat-message" key={message.id}>
            <div className="fan-avatar">
              {message.name.charAt(0).toUpperCase()}
            </div>

            <div className="chat-content">
              <div className="chat-meta">
                <strong>{message.name}</strong>
                <small>
                  {new Date(message.createdAt)
                    .toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit"
                    })}
                </small>
              </div>

              <p>{message.text}</p>
            </div>
          </article>
        ))}
      </div>
      <div className="chat-quick-replies"
        role="group"
        aria-label="Quick chat messages">

        {quickMessages.map((message) => (
          <button
            key={message}
            type="button"
            disabled={loading}
            onClick={() => {
              setText(message);
              setError("");
            }}
          >
            {message}
          </button>
        ))}

      </div>
      <form className="chat-form" onSubmit={sendMessage}>
        <input
          value={text}
          maxLength={500}
          aria-label="Chat message"
          placeholder="Share your thoughts..."
          onChange={(e) => setText(e.target.value)}
        />

        <button
          className="primary-button"
          type="submit"
          disabled={loading || !text.trim()}
        >
          {loading ? "..." : "Send"}
        </button>
      </form>

      {!token && (
        <button
          className="text-button"
          onClick={onRequireAuth}
        >
          Sign in to join the conversation
        </button>
      )}

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}