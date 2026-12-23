export interface Delivery {
  batterRuns: number;
  extras: number;
  extrasType: "wide" | "no-ball" | null;
  totalRuns: number;
  isWicket: boolean;
  isLegal: boolean;
}

export function generateDelivery(
  random: () => number = Math.random
): Delivery {
  const roll = random();

  let batterRuns = 0;
  let extras = 0;
  let extrasType: Delivery["extrasType"] = null;
  let isWicket = false;
  let isLegal = true;

  if (roll < 0.03) {
    extras = 1;
    extrasType = "wide";
    isLegal = false;

  } else if (roll < 0.05) {
    extras = 1;
    extrasType = "no-ball";
    isLegal = false;

  } else if (roll < 0.10) {
    isWicket = true;

  } else if (roll < 0.43) {
    batterRuns = 0;

  } else if (roll < 0.73) {
    batterRuns = 1;

  } else if (roll < 0.83) {
    batterRuns = 2;

  } else if (roll < 0.85) {
    batterRuns = 3;

  } else if (roll < 0.95) {
    batterRuns = 4;

  } else {
    batterRuns = 6;
  }

  return {
    batterRuns,
    extras,
    extrasType,
    totalRuns: batterRuns + extras,
    isWicket,
    isLegal
  };
}