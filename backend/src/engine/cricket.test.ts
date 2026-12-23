import test from "node:test";
import assert from "node:assert/strict";

import { calculateScore } from "./cricket";
import { generateDelivery } from "./delivery";
import { playBall, MatchState } from "./matchEngine";
import { initialBattingState } from "./batting";

function initialMatch(): MatchState {
  return {
    id: "demo",
    cycle: 1,
    innings: 1,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    lastSeq: 0,
    target: null,
    status: "live",
    batting: initialBattingState(),
    teamOne: "Bengaluru Strikers",
    teamTwo: "Mumbai Thunder"
  };
}

test("Correct overs and run rate", () => {
  const score = calculateScore(65, 2, 47);

  assert.equal(score.overs, "7.5");
  assert.equal(score.runRate, 8.3);
});

test("Zero legal balls", () => {
  assert.equal(calculateScore(0, 0, 0).runRate, 0);
});

test("Wide adds runs but not a legal ball", () => {
  const delivery = generateDelivery(() => 0.01);
  const { nextState } = playBall(initialMatch(), delivery);

  assert.equal(nextState.runs, 1);
  assert.equal(nextState.legalBalls, 0);
});

test("No-ball does not increase legal balls", () => {
  const delivery = generateDelivery(() => 0.04);
  const { nextState } = playBall(initialMatch(), delivery);

  assert.equal(nextState.runs, 1);
  assert.equal(nextState.legalBalls, 0);
});

test("Wicket increases wicket count", () => {
  const delivery = generateDelivery(() => 0.07);
  const { nextState } = playBall(initialMatch(), delivery);

  assert.equal(nextState.wickets, 1);
  assert.equal(nextState.legalBalls, 1);
});

test("Sequence increases after every ball", () => {
  const first = playBall(initialMatch());
  const second = playBall(first.nextState);

  assert.equal(first.ball.seq, 1);
  assert.equal(second.ball.seq, 2);
});

test("Second innings starts after 120 legal balls", () => {
  const state = {
    ...initialMatch(),
    runs: 150,
    legalBalls: 119
  };

  const dot = generateDelivery(() => 0.2);

  const first = playBall(state, dot);
  assert.equal(first.nextState.status, "innings_break");

  const second = playBall(first.nextState, dot);

  assert.equal(second.nextState.innings, 2);
  assert.equal(second.nextState.target, 151);
});

test("New match cycle preserves sequence", () => {
  const state = {
    ...initialMatch(),
    status: "completed",
    lastSeq: 240
  };

  const result = playBall(state);

  assert.equal(result.nextState.cycle, 2);
  assert.equal(result.ball.seq, 241);
});