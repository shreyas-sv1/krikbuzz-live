import { test } from "node:test";
import assert from "node:assert/strict";

import {
  canReserveAIRequest,
  type AIUsageCounters
} from "./aiBudgetPolicy";

import {
  containsObviousAbuse,
  isApprovedQuickChat,
  isValidDisplayName
} from "./moderationRules";

const emptyUsage: AIUsageCounters = {
  total: 0,
  used: 0,
  minute_used: 0,
  background_minute_used: 0,
  moderation_daily: 0,
  moderation_minute: 0,
  interactive_daily: 0,
  interactive_minute: 0
};

test("Allows AI requests with available quota", () => {
  assert.equal(
    canReserveAIRequest("moderation", emptyUsage),
    true
  );

  assert.equal(
    canReserveAIRequest("commentary", emptyUsage),
    true
  );
});

test("Enforces commentary daily limit", () => {
  assert.equal(
    canReserveAIRequest("commentary", {
      ...emptyUsage,
      total: 50,
      used: 50
    }),
    false
  );
});

test("Ask cannot consume protected moderation capacity", () => {
  assert.equal(
    canReserveAIRequest("interactive", {
      ...emptyUsage,
      total: 70,
      used: 10,
      interactive_daily: 10
    }),
    false
  );
});

test("Moderation can use its reserved daily capacity", () => {
  assert.equal(
    canReserveAIRequest("moderation", {
      ...emptyUsage,
      total: 70,
      interactive_daily: 10
    }),
    true
  );
});

test("Moderation cannot consume protected Ask capacity", () => {
  assert.equal(
    canReserveAIRequest("moderation", {
      ...emptyUsage,
      total: 85,
      used: 25,
      moderation_daily: 25
    }),
    false
  );
});

test("Ask can use its protected daily capacity", () => {
  assert.equal(
    canReserveAIRequest("interactive", {
      ...emptyUsage,
      total: 85,
      moderation_daily: 25
    }),
    true
  );
});

test("Preserves moderation requests within each minute", () => {
  assert.equal(
    canReserveAIRequest("interactive", {
      ...emptyUsage,
      total: 6,
      used: 1,
      minute_used: 6,
      background_minute_used: 5,
      interactive_daily: 1,
      interactive_minute: 1
    }),
    false
  );
});

test("Moderation can use its reserved minute capacity", () => {
  assert.equal(
    canReserveAIRequest("moderation", {
      ...emptyUsage,
      total: 6,
      minute_used: 6,
      background_minute_used: 5,
      interactive_daily: 1,
      interactive_minute: 1
    }),
    true
  );
});

test("Global daily limit still applies to moderation", () => {
  assert.equal(
    canReserveAIRequest("moderation", {
      ...emptyUsage,
      total: 95,
      moderation_daily: 25,
      interactive_daily: 10
    }),
    false
  );
});

test("Global minute limit cannot be bypassed", () => {
  assert.equal(
    canReserveAIRequest("moderation", {
      ...emptyUsage,
      total: 9,
      minute_used: 9,
      interactive_minute: 1
    }),
    false
  );
});

test("Approves neutral quick-chat messages", () => {
  assert.equal(
    isApprovedQuickChat("Great cricket match!"),
    true
  );
});

test("Approves predefined team encouragement", () => {
  assert.equal(
    isApprovedQuickChat("Come on Mumbai Thunder!"),
    true
  );
});

test("Rejects additional unapproved quick-chat text", () => {
  assert.equal(
    isApprovedQuickChat(
      "Great cricket match! You are an idiot."
    ),
    false
  );
});

test("Blocks obvious abusive messages", () => {
  assert.equal(
    containsObviousAbuse("You are an idiot."),
    true
  );
});

test("Recognizes abuse with invisible characters", () => {
  assert.equal(
    containsObviousAbuse("id\u200Biot"),
    true
  );
});

test("Accepts normal display names", () => {
  assert.equal(
    isValidDisplayName("Arunkumar Biradar"),
    true
  );

  assert.equal(
    isValidDisplayName("Contract Test Fan"),
    true
  );
});

test("Rejects obviously abusive display names", () => {
  assert.equal(
    isValidDisplayName("Idiot Fan"),
    false
  );
});

test("Rejects invalid display-name markup", () => {
  assert.equal(
    isValidDisplayName("<script>"),
    false
  );
});