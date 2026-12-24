import test from "node:test";
import assert from "node:assert/strict";

import {
  crossedMilestone,
  isFiveWicketHaul
} from "./milestones";

test("Half-century at exactly 50 runs", () => {
  assert.equal(
    crossedMilestone(49, 50, 50),
    true
  );
});

test("Half-century when crossing 50 runs", () => {
  assert.equal(
    crossedMilestone(48, 54, 50),
    true
  );
});

test("Half-century is not repeated", () => {
  assert.equal(
    crossedMilestone(50, 54, 50),
    false
  );
});

test("Century at exactly 100 runs", () => {
  assert.equal(
    crossedMilestone(99, 100, 100),
    true
  );
});

test("Century when crossing 100 runs", () => {
  assert.equal(
    crossedMilestone(97, 103, 100),
    true
  );
});

test("Century is not repeated", () => {
  assert.equal(
    crossedMilestone(100, 104, 100),
    false
  );
});

test("Five-wicket haul occurs at five wickets", () => {
  assert.equal(isFiveWicketHaul(5), true);
});

test("Five-wicket haul is not triggered early", () => {
  assert.equal(isFiveWicketHaul(4), false);
});

test("Five-wicket haul is not repeated", () => {
  assert.equal(isFiveWicketHaul(6), false);
});