import { useEffect, useState } from "react";
import { apiFetch, matchSocketUrl } from "../services/api";

import type {
  Match,
  Ball,
  MatchEvent,
  ChatMessage,
  LeaderboardEntry
} from "../types";

import type {
  InningsSummary
} from "../components/SummaryPanel";

type LiveEvent = MatchEvent | (
  InningsSummary & {
    type: "innings_summary";
  }
);

export function useLiveMatch(matchId = "demo") {
  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [leaderboard, setLeaderboard] =
    useState<LeaderboardEntry[]>([]);

  const [summaries, setSummaries] =
    useState<InningsSummary[]>([]);

  const [summaryLoading, setSummaryLoading] =
    useState(true);

  const [summaryError, setSummaryError] =
    useState("");

  const [connection, setConnection] =
    useState("connecting");

  const [error, setError] = useState("");

  useEffect(() => {
    let socket: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let lastSeq = 0;
    let retryDelay = 1000;

    function updateMatch(ball: Ball) {
      setMatch((previous) => previous
        ? {
            ...previous,
            score: ball.score,
            cycle: ball.cycle,
            innings: ball.innings,
            lastSeq: ball.seq,
            target: ball.score.target ?? null,
            status: ball.score.status ?? "live"
          }
        : null
      );
    }

    // Merge summaries without duplicates
    function mergeSummaries(
      incoming: InningsSummary[]
    ) {
      setSummaries((previous) => {
        const merged = new Map<string, InningsSummary>();

        [...previous, ...incoming]
          .filter(item => item.matchId === matchId)
          .forEach((item) => {
            merged.set(
              `${item.cycle}-${item.innings}`,
              item
            );
          });

        return [...merged.values()]
          .sort((a, b) => b.endSeq - a.endSeq)
          .slice(0, 2);
      });
    }

    // Retrieve persisted innings summaries
    async function refreshSummaries() {
      try {
        const result = await apiFetch<{
          summaries: InningsSummary[];
        }>(
          `/api/matches/${matchId}/summaries`
        );

        if (stopped) return;

        mergeSummaries(result.summaries);
        setSummaryError("");

      } catch (err) {
        if (stopped) return;

        setSummaryError(
          "Unable to retrieve innings summaries."
        );

        console.error(
          "Summary fetch failed:",
          err
        );

      } finally {
        if (!stopped) {
          setSummaryLoading(false);
        }
      }
    }

    async function refreshSocial() {
      try {
        const [chat, ranks] = await Promise.all([
          apiFetch<{ messages: ChatMessage[] }>(
            `/api/matches/${matchId}/chat`
          ),

          apiFetch<{ leaderboard: LeaderboardEntry[] }>(
            `/api/matches/${matchId}/leaderboard`
          )
        ]);

        if (stopped) return;

        setMessages((previous) => {
          const merged = new Map<number, ChatMessage>();

          [...chat.messages, ...previous].forEach(
            (message) => merged.set(message.id, message)
          );

          return [...merged.values()]
            .sort((a, b) => a.id - b.id)
            .slice(-100);
        });

        setLeaderboard(ranks.leaderboard);

      } catch (err) {
        console.error(
          "Social data fetch failed:",
          err
        );
      }
    }

    function connect() {
      if (stopped) return;

      socket = new WebSocket(
        matchSocketUrl(matchId, lastSeq)
      );

      socket.onopen = () => {
        if (stopped) return;

        setConnection("live");
        setError("");
        retryDelay = 1000;

        void refreshSocial();
        void refreshSummaries();
      };

      socket.onmessage = ({ data }) => {
        if (stopped) return;

        const event: LiveEvent = JSON.parse(data);

        if (event.type === "ball") {
          if (event.seq <= lastSeq) return;

          if (event.seq !== lastSeq + 1) {
            socket?.close();
            return;
          }

          lastSeq = event.seq;

          updateMatch(event);

          setBalls((previous) =>
            [...previous, event].slice(-60)
          );
        }

        if (event.type === "chat") {
          setMessages((previous) => {
            if (previous.some(
              (message) => message.id === event.message.id
            )) {
              return previous;
            }

            return [
              ...previous,
              event.message
            ].slice(-100);
          });
        }

        if (event.type === "leaderboard") {
          setLeaderboard(event.leaderboard);
        }

        if (event.type === "commentary") {
          setBalls((previous) =>
            previous.map((ball) =>
              ball.seq === event.seq
                ? {
                    ...ball,
                    commentary: event.commentary
                  }
                : ball
            )
          );
        }

        // Receive new innings summary in realtime
        if (event.type === "innings_summary") {
          mergeSummaries([event]);

          setSummaryLoading(false);
          setSummaryError("");
        }
      };

      socket.onerror = () => {
        socket?.close();
      };

      socket.onclose = () => {
        if (stopped) return;

        setConnection("reconnecting");

        timer = setTimeout(connect, retryDelay);

        retryDelay = Math.min(
          retryDelay * 2,
          10000
        );
      };
    }

    async function initialize() {
      try {
        const data = await apiFetch<{
          matches: Match[];
        }>(
          "/api/matches"
        );

        const currentMatch = data.matches.find(
          (item) => item.id === matchId
        );

        if (!currentMatch) {
          throw new Error("Match not found");
        }

        const history = await apiFetch<{
          balls: Ball[];
        }>(
          `/api/matches/${matchId}/balls?since=${
            Math.max(0, currentMatch.lastSeq - 60)
          }`
        );

        if (stopped) return;

        setMatch(currentMatch);
        setBalls(history.balls.slice(-60));

        const latest = history.balls.at(-1);

        lastSeq = currentMatch.lastSeq;

        if (latest && latest.seq >= lastSeq) {
          lastSeq = latest.seq;
          updateMatch(latest);
        }

        connect();

      } catch (err) {
        if (stopped) return;

        setConnection("offline");

        setError(
          err instanceof Error
            ? err.message
            : "Failed to connect"
        );

        timer = setTimeout(initialize, 3000);
      }
    }

    void initialize();

    return () => {
      stopped = true;
      clearTimeout(timer);
      socket?.close();
    };

  }, [matchId]);

  return {
    match,
    balls,
    messages,
    leaderboard,
    summaries,
    summaryLoading,
    summaryError,
    connection,
    error
  };
}