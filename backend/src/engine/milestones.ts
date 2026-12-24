export function crossedMilestone(
  previousRuns: number,
  currentRuns: number,
  milestone: number
): boolean {
  return (
    previousRuns < milestone &&
    currentRuns >= milestone
  );
}

export function isFiveWicketHaul(
  wickets: number
): boolean {
  return wickets === 5;
}