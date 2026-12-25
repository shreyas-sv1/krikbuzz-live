import { test } from "node:test";
import assert from "node:assert/strict";

import {
  isGroundedCommentary,
  type CommentaryBall
} from "./commentaryService";

const base: CommentaryBall = {
  seq: 1,
  innings: 1,
  over: 1,
  batter: "Rohan Sharma",
  bowler: "Yash Thakur",
  batterRuns: 4,
  extras: 0,
  extrasType: null,
  totalRuns: 4,
  isWicket: false,
  isLegal: true
};

test("Accepts correct boundary commentary", () => {
  assert.equal(
    isGroundedCommentary(
      base,
      "Four! Rohan Sharma scores four runs."
    ),
    true
  );
});

test("Rejects incorrect run count", () => {
  assert.equal(
    isGroundedCommentary(
      base,
      "Rohan Sharma scores six runs."
    ),
    false
  );
});

test("Rejects invented player names", () => {
  assert.equal(
    isGroundedCommentary(
      base,
      "Virat Kohli scores four runs."
    ),
    false
  );
});

test("Rejects invented shot type", () => {
  assert.equal(
    isGroundedCommentary(
      base,
      "Rohan Sharma hits a cover drive for four."
    ),
    false
  );
});

test("Rejects wicket claim on a boundary", () => {
  assert.equal(
    isGroundedCommentary(
      base,
      "Wicket! Rohan Sharma is out."
    ),
    false
  );
});

test("Accepts actual wicket commentary", () => {
  const ball = {
    ...base,
    batterRuns: 0,
    totalRuns: 0,
    isWicket: true
  };

  assert.equal(
    isGroundedCommentary(
      ball,
      "Yash Thakur dismisses Rohan Sharma."
    ),
    true
  );
});

test("Rejects invented dismissal method", () => {
  const ball = {
    ...base,
    batterRuns: 0,
    totalRuns: 0,
    isWicket: true
  };

  assert.equal(
    isGroundedCommentary(
      ball,
      "Rohan Sharma is caught behind."
    ),
    false
  );
});

test("Accepts dot-ball commentary", () => {
  const ball = {
    ...base,
    batterRuns: 0,
    totalRuns: 0
  };

  assert.equal(
    isGroundedCommentary(
      ball,
      "No run for Rohan Sharma."
    ),
    true
  );
});

test("Accepts correct wide commentary", () => {
  const ball: CommentaryBall = {
    ...base,
    batterRuns: 0,
    extras: 1,
    extrasType: "wide",
    totalRuns: 1,
    isLegal: false
  };

  assert.equal(
    isGroundedCommentary(
      ball,
      "Wide from Yash Thakur. One run added."
    ),
    true
  );
});

test("Rejects wide described as no-ball", () => {
  const ball: CommentaryBall = {
    ...base,
    batterRuns: 0,
    extras: 1,
    extrasType: "wide",
    totalRuns: 1,
    isLegal: false
  };

  assert.equal(
    isGroundedCommentary(
      ball,
      "No-ball from Yash Thakur. One run added."
    ),
    false
  );
});

test("Accepts correct six commentary", () => {
  const ball = {
    ...base,
    batterRuns: 6,
    totalRuns: 6
  };

  assert.equal(
    isGroundedCommentary(
      ball,
      "Six! Rohan Sharma adds six runs."
    ),
    true
  );
});

test("Rejects invented player milestone", () => {
  assert.equal(
    isGroundedCommentary(
      base,
      "Rohan Sharma reaches his century."
    ),
    false
  );
});

test("Rejects empty commentary", () => {
  assert.equal(
    isGroundedCommentary(base, ""),
    false
  );
});