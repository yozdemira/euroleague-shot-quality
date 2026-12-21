import { elapsedSeconds, parseClock, toShots, type RawShotRow, type Shot } from './shots';

export type Problem = 'no location' | 'off court' | 'line mismatch' | 'duplicate' | 'score mismatch';

export interface CleanResult {
  shots: Shot[];
  rejected: Array<{ shot: Shot; problem: Problem }>;
}

const LINE_TOLERANCE = 25;

export function cleanShots(gameId: string, rows: RawShotRow[]): CleanResult {
  const result: CleanResult = { shots: [], rejected: [] };
  const seen = new Set<string>();

  for (const shot of toShots(gameId, rows)) {
    const key = [shot.playerId, shot.minute, shot.secondsLeft, shot.value, shot.made, shot.x, shot.y].join('|');
    const problem = locationProblem(shot) ?? (seen.has(key) ? 'duplicate' : scoreProblem(shot, rows));
    seen.add(key);
    if (problem) {
      result.rejected.push({ shot, problem });
    } else {
      result.shots.push(shot);
    }
  }
  return result;
}

function locationProblem({ x, y, zone, value }: Shot): Problem | undefined {
  if (!zone || (x === 0 && y === 0) || (x === -1 && y === -1)) {
    return 'no location';
  }
  if (Math.abs(x) > 750 || y < -157.5 || y > 2642.5) {
    return 'off court';
  }
  const past = centimetresPastLine(x, y);
  return (value === 3 ? past < -LINE_TOLERANCE : past > LINE_TOLERANCE) ? 'line mismatch' : undefined;
}

export function centimetresPastLine(x: number, y: number): number {
  return Math.max(Math.hypot(x, y) - 675, y < 141.5 ? Math.abs(x) - 660 : -Infinity);
}

function scoreProblem(shot: Shot, rows: RawShotRow[]): Problem | undefined {
  const at = elapsedSeconds(shot.minute, shot.secondsLeft);
  let lead = 0;
  let sameSecondFor = shot.made ? -shot.value : 0;
  let sameSecondAgainst = 0;
  for (const row of rows) {
    const time = elapsedSeconds(row.MINUTE, parseClock(row.CONSOLE));
    const own = row.TEAM.trim() === shot.team;
    if (time < at) {
      lead += own ? row.POINTS : -row.POINTS;
    } else if (time === at && own) {
      sameSecondFor += row.POINTS;
    } else if (time === at) {
      sameSecondAgainst += row.POINTS;
    }
  }
  const possible = shot.scoreDiff >= lead - sameSecondAgainst && shot.scoreDiff <= lead + sameSecondFor;
  return possible ? undefined : 'score mismatch';
}
