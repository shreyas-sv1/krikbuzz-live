import type {
  CommentaryBall
} from "./commentaryService";

export function fallbackCommentary(
  ball: CommentaryBall
): string {

  const {
    batter,
    bowler,
    batterRuns,
    extras,
    extrasType,
    totalRuns,
    isWicket,
    seq
  } = ball;

  let lines: string[];

  if (isWicket) {
    lines = [
      `WICKET! ${bowler} dismisses ${batter}.`,
      `${batter} is out! A wicket for ${bowler}.`,
      `${bowler} strikes as ${batter} departs.`
    ];

  } else if (extrasType === "wide") {
    lines = [
      `Wide from ${bowler}. ${extras} extra run(s) added.`,
      `Wide ball! ${totalRuns} run(s) added.`,
      `${bowler} concedes ${extras} run(s) through a wide.`
    ];

  } else if (extrasType === "no-ball") {
    lines = [
      `No-ball from ${bowler}. ${totalRuns} run(s) added.`,
      `No-ball! ${totalRuns} run(s) added.`,
      `Illegal delivery from ${bowler}.`
    ];

  } else if (extras > 0) {
    lines = [
      `${totalRuns} run(s) added, including ${extras} extra run(s).`
    ];

  } else if (batterRuns === 0) {
    lines = [
      `Dot ball from ${bowler} to ${batter}.`,
      `No run for ${batter} on this delivery.`,
      `${bowler} concedes no runs.`,
      `A scoreless delivery from ${bowler}.`
    ];

  } else if (batterRuns === 1) {
    lines = [
      `${batter} adds a single.`,
      `One run for ${batter}.`,
      `${bowler} concedes a single.`,
      `A single run recorded for ${batter}.`
    ];

  } else if (batterRuns === 2) {
    lines = [
      `Two runs for ${batter}.`,
      `${batter} adds a couple of runs.`,
      `${bowler} concedes two runs.`
    ];

  } else if (batterRuns === 3) {
    lines = [
      `Three runs for ${batter}!`,
      `${batter} adds three to the total.`,
      `${bowler} concedes three runs.`
    ];

  } else if (batterRuns === 4) {
    lines = [
      `FOUR! ${batter} adds four runs.`,
      `Boundary! Four runs for ${batter}.`,
      `${batter} scores four off ${bowler}.`,
      `Four runs for ${batter}!`
    ];

  } else if (batterRuns === 6) {
    lines = [
      `SIX! ${batter} adds six runs.`,
      `Maximum! Six runs for ${batter}.`,
      `${batter} scores six off ${bowler}!`,
      `Six runs added to the total!`
    ];

  } else {
    lines = [
      `${batter} scores ${batterRuns} run(s).`
    ];
  }

  return lines[seq % lines.length];
}