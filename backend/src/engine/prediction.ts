export type PredictionBucket = "0-5" | "6-10" | "11+";

const buckets: PredictionBucket[] = [
  "0-5",
  "6-10",
  "11+"
];

export function getRunsBucket(
  runs: number
): PredictionBucket {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function calculatePredictionPoints(
  predicted: PredictionBucket,
  actualRuns: number
): number {
  const actualBucket = getRunsBucket(actualRuns);

  const difference = Math.abs(
    buckets.indexOf(predicted) -
    buckets.indexOf(actualBucket)
  );

  if (difference === 0) return 10;
  if (difference === 1) return 3;

  return 0;
}