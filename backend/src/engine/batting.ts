import { Delivery } from "./delivery";

export interface BattingState {
  strikerIndex: number;
  nonStrikerIndex: number;
  nextBatterIndex: number;
}

export function initialBattingState(): BattingState {
  return {
    strikerIndex: 0,
    nonStrikerIndex: 1,
    nextBatterIndex: 2
  };
}

export function updateBattingState(
  current: BattingState,
  delivery: Delivery,
  legalBallsAfter: number
): BattingState {

  const state = { ...current };

  // Replace dismissed batter
  if (delivery.isWicket) {
    if (state.nextBatterIndex < 11) {
      state.strikerIndex = state.nextBatterIndex;
      state.nextBatterIndex++;
    }
  }

  // Rotate strike after an odd number of runs
  if (delivery.batterRuns % 2 !== 0) {
    [state.strikerIndex, state.nonStrikerIndex] =
      [state.nonStrikerIndex, state.strikerIndex];
  }

  // Rotate strike at the end of an over
  if (
    delivery.isLegal &&
    legalBallsAfter % 6 === 0
  ) {
    [state.strikerIndex, state.nonStrikerIndex] =
      [state.nonStrikerIndex, state.strikerIndex];
  }

  return state;
}