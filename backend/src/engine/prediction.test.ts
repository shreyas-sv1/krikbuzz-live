import test from "node:test";
import assert from "node:assert/strict";

import {
  getRunsBucket,
  calculatePredictionPoints
} from "./prediction";

test("Correct bucket boundaries", () => {
  assert.equal(getRunsBucket(0), "0-5");
  assert.equal(getRunsBucket(5), "0-5");
  assert.equal(getRunsBucket(6), "6-10");
  assert.equal(getRunsBucket(10), "6-10");
  assert.equal(getRunsBucket(11), "11+");
});

test("Correct prediction earns 10 points", () => {
  assert.equal(calculatePredictionPoints("6-10", 8), 10);
});

test("Adjacent prediction earns 3 points", () => {
  assert.equal(calculatePredictionPoints("0-5", 8), 3);
  assert.equal(calculatePredictionPoints("11+", 8), 3);
});

test("Incorrect distant prediction earns zero", () => {
  assert.equal(calculatePredictionPoints("0-5", 15), 0);
  assert.equal(calculatePredictionPoints("11+", 3), 0);
});