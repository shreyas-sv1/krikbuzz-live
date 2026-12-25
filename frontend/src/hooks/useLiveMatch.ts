import { useEffect, useState } from "react";

import { apiFetch, matchSocketUrl } from "../services/api";

import {
  saveScoreSnapshot,
  loadScoreSnapshot
} from "../services/scoreCache";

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

interface ScoreSnapshot {
  match: Match;
  balls: Ball[];
  savedAt: number;
}

const MAX_DISPLAY_BALLS = 60;
const REPLAY_RENDER_INTERVAL = 100;
const CACHE_SAVE_INTERVAL = 500;

export function useLiveMatch(matchId = "demo") {
  const [snapshot, setSnapshot] =
    useState<ScoreSnapshot | null>(
      () => loadScoreSnapshot(matchId)
    );

  const match = snapshot?.match.id === matchId
    ? snapshot.match
    : null;

  const balls = match ? snapshot!.balls : [];

  const [messages, setMessages] =
    useState<ChatMessage[]>([]);

  const [leaderboard, setLeaderboard] =
    useState<LeaderboardEntry[]>([]);

  const [summaries, setSummaries] =
    useState<InningsSummary[]>([]);

  const [summaryLoading, setSummaryLoading] =
    useState(true);

  const [summaryError, setSummaryError] =
    useState("");

  const [connection, setConnection] = useState(
    navigator.onLine ? "connecting" : "offline"
  );

  const [error, setError] = useState("");

  useEffect(() => {
    let socket: WebSocket | undefined;

    let timer: ReturnType<typeof setTimeout>;

    let cacheTimer:
      ReturnType<typeof setTimeout> | undefined;

    let renderTimer:
      ReturnType<typeof setTimeout> | undefined;

    let stopped = false;
    let retryDelay = 1000;

    let current = loadScoreSnapshot(matchId);

    let lastSeq = current?.match.lastSeq ?? 0;

    let replayThrough = lastSeq;

    // Save the latest processed sequence and scorecard.
    function scheduleCacheSave() {
      if (cacheTimer !== undefined) return;

      cacheTimer = setTimeout(() => {
        cacheTimer = undefined;

        if (current) {
          saveScoreSnapshot(
            current.match,
            current.balls
          );
        }
      }, CACHE_SAVE_INTERVAL);
    }

    // Immediately publish the latest snapshot.
    function flushSnapshot() {
      if (renderTimer !== undefined) {
        clearTimeout(renderTimer);
        renderTimer = undefined;
      }

      if (current && !stopped) {
        setSnapshot(current);
      }
    }

    // Limit React renders during large historical replays.
    function scheduleSnapshotRender() {
      if (renderTimer !== undefined) return;

      renderTimer = setTimeout(() => {
        renderTimer = undefined;

        if (current && !stopped) {
          setSnapshot(current);
        }
      }, REPLAY_RENDER_INTERVAL);
    }

    // Process every delivery while retaining only
    // the most recent balls for display.
    function publishSnapshot(
      updatedMatch: Match,
      updatedBalls: Ball[],
      replaying = false
    ) {
      current = {
        match: updatedMatch,
        balls: updatedBalls.slice(-MAX_DISPLAY_BALLS),
        savedAt: Date.now()
      };

      if (replaying) {
        scheduleSnapshotRender();
      } else {
        flushSnapshot();
      }

      scheduleCacheSave();
    }

    function applyBall(
      previous: Match,
      ball: Ball
    ): Match {
      return {
        ...previous,
        score: ball.score,
        cycle: ball.cycle,
        innings: ball.innings,
        lastSeq: ball.seq,
        target: ball.score.target ?? null,
        status: ball.score.status ?? "live"
      };
    }

    function mergeSummaries(
      incoming: InningsSummary[]
    ) {
      setSummaries((previous) => {
        const merged =
          new Map<string, InningsSummary>();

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

        console.error("Summary fetch failed:", err);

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

          apiFetch<{
            leaderboard: LeaderboardEntry[];
          }>(
            `/api/matches/${matchId}/leaderboard`
          )
        ]);

        if (stopped) return;

        setMessages((previous) => {
          const merged =
            new Map<number, ChatMessage>();

          [...chat.messages, ...previous].forEach(
            (message) => merged.set(
              message.id,
              message
            )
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

    function scheduleRetry() {
      if (stopped) return;

      clearTimeout(timer);

      timer = setTimeout(() => {
        void initialize();
      }, retryDelay);

      retryDelay = Math.min(
        retryDelay * 2,
        10000
      );
    }

    function connect() {
      if (stopped) return;

      const ws = new WebSocket(
        matchSocketUrl(matchId, lastSeq)
      );

      socket = ws;

      ws.onopen = () => {
        if (stopped || socket !== ws) return;

        setConnection(
          lastSeq >= replayThrough
            ? "live"
            : "reconnecting"
        );

        setError("");
        retryDelay = 1000;

        void refreshSocial();
        void refreshSummaries();
      };

      ws.onmessage = ({ data }) => {
        if (stopped || socket !== ws) return;

        let event: LiveEvent;

        try {
          event = JSON.parse(data);
        } catch {
          return;
        }

        if (event.type === "ball") {
          // Ignore duplicate deliveries.
          if (event.seq <= lastSeq) return;

          // Never skip a missing delivery.
          if (
            event.seq !== lastSeq + 1 ||
            !current
          ) {
            console.warn(
              "Sequence gap detected.",
              {
                expected: lastSeq + 1,
                received: event.seq
              }
            );

            ws.close();
            return;
          }

          const wasReplaying =
            lastSeq < replayThrough;

          const stillReplaying =
            event.seq < replayThrough;

          const updatedMatch =
            applyBall(current.match, event);

          const updatedBalls = [
            ...current.balls,
            event
          ];

          // Advance only after a correctly ordered ball.
          lastSeq = event.seq;

          publishSnapshot(
            updatedMatch,
            updatedBalls,
            stillReplaying
          );

          if (
            wasReplaying &&
            !stillReplaying
          ) {
            console.info(
              `Replay caught up to sequence ${lastSeq}`
            );

            setConnection("live");
          }
        }

        if (event.type === "chat") {
          setMessages((previous) => {
            if (previous.some(
              (message) =>
                message.id === event.message.id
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

        if (
          event.type === "commentary" &&
          current
        ) {
          current = {
            ...current,
            balls: current.balls.map((ball) =>
              ball.seq === event.seq
                ? {
                    ...ball,
                    commentary: event.commentary,
                    commentarySource: "ai" as const
                  }
                : ball
            )
          };

          if (lastSeq < replayThrough) {
            scheduleSnapshotRender();
          } else {
            flushSnapshot();
          }

          scheduleCacheSave();
        }

        if (event.type === "innings_summary") {
          mergeSummaries([event]);

          setSummaryLoading(false);
          setSummaryError("");
        }
      };

      ws.onerror = () => {
        ws.close();
      };

      ws.onclose = () => {
        if (stopped || socket !== ws) return;

        socket = undefined;

        // Preserve the last successfully processed ball.
        flushSnapshot();

        setConnection(
          navigator.onLine
            ? "reconnecting"
            : "offline"
        );

        scheduleRetry();
      };
    }

    async function initialize() {
      if (stopped) return;

      if (!navigator.onLine) {
        setConnection("offline");
        setSummaryLoading(false);

        scheduleRetry();
        return;
      }

      try {
        const data = await apiFetch<{
          matches: Match[];
        }>("/api/matches", {
          signal: AbortSignal.timeout(15000)
        });

        if (stopped) return;

        const currentMatch = data.matches.find(
          item => item.id === matchId
        );

        if (!currentMatch) {
          throw new Error("Match not found");
        }

        replayThrough = currentMatch.lastSeq;

        // Fetch recent history only on a first visit
        // or when the server sequence has been reset.
        //
        // Returning users with a valid cached sequence
        // always receive complete missed-ball replay.
        if (
          !current ||
          current.match.lastSeq >
            currentMatch.lastSeq
        ) {
          const since = Math.max(
            0,
            currentMatch.lastSeq - MAX_DISPLAY_BALLS
          );

          const history = await apiFetch<{
            balls: Ball[];
          }>(
            `/api/matches/${matchId}/balls?since=${since}`,
            {
              signal: AbortSignal.timeout(15000)
            }
          );

          if (stopped) return;

          const latest = history.balls.at(-1);

          const updatedMatch =
            latest &&
            latest.seq >= currentMatch.lastSeq
              ? applyBall(currentMatch, latest)
              : currentMatch;

          publishSnapshot(
            updatedMatch,
            history.balls
          );

          lastSeq = updatedMatch.lastSeq;

        } else {
          // Resume from the last successfully processed
          // sequence, regardless of the replay gap.
          lastSeq = current.match.lastSeq;

          const missedBalls =
            currentMatch.lastSeq - lastSeq;

          if (missedBalls > 0) {
            console.info(
              `Recovering ${missedBalls} missed deliveries`,
              {
                since: lastSeq,
                through: currentMatch.lastSeq
              }
            );

            setConnection("reconnecting");
          }
        }

        // The server handles ordered, paginated replay.
        connect();

      } catch (err) {
        if (stopped) return;

        setConnection("offline");
        setSummaryLoading(false);

        setError(
          err instanceof Error
            ? err.message
            : "Failed to connect"
        );

        scheduleRetry();
      }
    }

    function handleOffline() {
      setConnection("offline");

      socket?.close();
    }

    window.addEventListener(
      "offline",
      handleOffline
    );

    void initialize();

    return () => {
      stopped = true;

      clearTimeout(timer);

      if (renderTimer !== undefined) {
        clearTimeout(renderTimer);
      }

      if (cacheTimer !== undefined) {
        clearTimeout(cacheTimer);

        if (current) {
          saveScoreSnapshot(
            current.match,
            current.balls
          );
        }
      }

      window.removeEventListener(
        "offline",
        handleOffline
      );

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
    error,
    lastUpdated: match
      ? snapshot!.savedAt
      : null
  };
}