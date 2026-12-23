import {
  calculateScore,
  getOverNumber,
  isInningsComplete
} from "./cricket";

import { generateDelivery, Delivery } from "./delivery";
import { getBattingPlayers, getBowler } from "./teams";
import {
  BattingState,
  initialBattingState,
  updateBattingState
} from "./batting";

export interface MatchState {
  id: string;
  cycle: number;
  innings: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  lastSeq: number;
  target: number | null;
  status: string;
  batting: BattingState;
  teamOne: string;
  teamTwo: string;
}

export function playBall(
  current: MatchState,
  delivery: Delivery = generateDelivery()
) {
  let state = { ...current };

  // Begin second innings
  if (state.status === "innings_break") {
    state = {
      ...state,
      innings: 2,
      target: state.runs + 1,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      status: "live",
      batting: initialBattingState()
    };
  }

  // Start a new demo game
  if (state.status === "completed") {
    state = {
      ...state,
      cycle: state.cycle + 1,
      innings: 1,
      target: null,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      status: "live",
      batting: initialBattingState()
    };
  }

  const battingPlayers = getBattingPlayers(state.innings);
  const overNumber = getOverNumber(state.legalBalls);

  const batter = battingPlayers[state.batting.strikerIndex];
  const bowler = getBowler(state.innings, overNumber);

  const runs = state.runs + delivery.totalRuns;

  const wickets = state.wickets +
    (delivery.isWicket ? 1 : 0);

  const legalBalls = state.legalBalls +
    (delivery.isLegal ? 1 : 0);

  const seq = state.lastSeq + 1;

  const inningsEnded = isInningsComplete(
    wickets,
    legalBalls,
    runs,
    state.target
  );

  const status = inningsEnded
    ? state.innings === 1
      ? "innings_break"
      : "completed"
    : "live";

  const score = {
    ...calculateScore(runs, wickets, legalBalls),
    target: state.target,
    battingTeam: state.innings === 1
      ? state.teamOne
      : state.teamTwo,
    inningsEnded,
    matchEnded: status === "completed",
    status
  };

  const ball = {
    type: "ball" as const,
    matchId: state.id,
    seq,
    cycle: state.cycle,
    innings: state.innings,
    over: overNumber,
    batter,
    bowler,
    ...delivery,
    score
  };

  const nextState: MatchState = {
    ...state,
    runs,
    wickets,
    legalBalls,
    lastSeq: seq,
    status,
    batting: updateBattingState(
      state.batting,
      delivery,
      legalBalls
    )
  };

  return { ball, nextState };
}