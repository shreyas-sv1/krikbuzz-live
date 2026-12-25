export interface User {
  id: number;
  name: string;
  email: string;
  role: "fan" | "admin";
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Score {
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target?: number | null;
  battingTeam?: string;
  inningsEnded?: boolean;
  matchEnded?: boolean;
  status?: string;
}

export interface Match {
  id: string;
  teamOne: string;
  teamTwo: string;
  innings: number;
  cycle: number;
  status: string;
  target: number | null;
  lastSeq: number;
  score: Score;
}

export interface Ball {
  type: "ball";
  matchId: string;
  seq: number;
  cycle: number;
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
  score: Score;
  commentary: string | null;
  createdAt: string;
  commentarySource?: "ai" | "template";
}

export type PredictionBucket = "0-5" | "6-10" | "11+";

export interface PredictionWindow {
  cycle: number;
  innings: number;
  over: number;
}

export interface Prediction {
  id: number;
  user_id: number;
  match_id: string;
  cycle: number;
  innings: number;
  over_number: number;
  bucket: PredictionBucket;
  points: number;
  status: "pending" | "settled" | "cancelled";
  created_at: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  name: string;
  points: number;
  settledPredictions: number;
  correctPredictions: number;
}

export interface ChatMessage {
  id: number;
  userId: number;
  matchId: string;
  name: string;
  text: string;
  createdAt: string;
}

export type MatchEvent =
  | Ball
  | {
      type: "chat";
      matchId: string;
      message: ChatMessage;
    }
  | {
      type: "leaderboard";
      matchId: string;
      asOfSeq: number;
      leaderboard: LeaderboardEntry[];
    }
  | {
      type: "commentary";
      matchId: string;
      seq: number;
      commentary: string;
    };