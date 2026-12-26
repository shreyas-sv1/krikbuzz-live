export type AIPurpose =
  | "commentary"
  | "summary"
  | "interactive"
  | "moderation";

export interface AIUsageCounters {
  total: number;
  used: number;
  minute_used: number;
  background_minute_used: number;
  moderation_daily: number;
  moderation_minute: number;
  interactive_daily: number;
  interactive_minute: number;
}

const TOTAL_DAILY_LIMIT = 95;
const TOTAL_MINUTE_LIMIT = 9;

const BACKGROUND_MINUTE_LIMIT = 5;

const DAILY_LIMITS: Record<AIPurpose, number> = {
  commentary: 50,
  summary: 10,
  interactive: 95,
  moderation: 95
};

// Protect capacity for new chat messages.
const MODERATION_DAILY_RESERVE = 25;
const MODERATION_MINUTE_RESERVE = 3;

// Protect capacity for unfamiliar Ask questions.
const ASK_DAILY_RESERVE = 10;
const ASK_MINUTE_RESERVE = 1;

export function canReserveAIRequest(
  purpose: AIPurpose,
  usage: AIUsageCounters
): boolean {
  const protectedDaily =
    (
      purpose !== "moderation"
        ? Math.max(
            0,
            MODERATION_DAILY_RESERVE -
              usage.moderation_daily
          )
        : 0
    ) +
    (
      purpose !== "interactive"
        ? Math.max(
            0,
            ASK_DAILY_RESERVE -
              usage.interactive_daily
          )
        : 0
    );

  const protectedMinute =
    (
      purpose !== "moderation"
        ? Math.max(
            0,
            MODERATION_MINUTE_RESERVE -
              usage.moderation_minute
          )
        : 0
    ) +
    (
      purpose !== "interactive"
        ? Math.max(
            0,
            ASK_MINUTE_RESERVE -
              usage.interactive_minute
          )
        : 0
    );

  const isBackground =
    purpose === "commentary" ||
    purpose === "summary";

  if (
    usage.total >=
      TOTAL_DAILY_LIMIT - protectedDaily ||

    usage.minute_used >=
      TOTAL_MINUTE_LIMIT - protectedMinute ||

    usage.used >= DAILY_LIMITS[purpose] ||

    (
      isBackground &&
      usage.background_minute_used >=
        BACKGROUND_MINUTE_LIMIT
    )
  ) {
    return false;
  }

  return true;
}