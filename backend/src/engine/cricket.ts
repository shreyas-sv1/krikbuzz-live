export function calculateScore(
  runs: number,
  wickets: number,
  legalBalls: number
) {
  const completedOvers = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;

  const runRate = legalBalls === 0
    ? 0
    : Number(((runs * 6) / legalBalls).toFixed(2));

  return {
    runs,
    wickets,
    legalBalls,
    overs: `${completedOvers}.${remainingBalls}`,
    runRate
  };
}

export function getOverNumber(legalBalls: number) {
  return Math.floor(legalBalls / 6) + 1;
}

export function isInningsComplete(
  wickets: number,
  legalBalls: number,
  runs: number,
  target: number | null
) {
  return (
    wickets >= 10 ||
    legalBalls >= 120 ||
    (target !== null && runs >= target)
  );
}