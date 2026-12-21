export interface RawShotRow {
  NUM_ANOT: number;
  TEAM: string;
  ID_PLAYER: string;
  PLAYER: string;
  ID_ACTION: string;
  POINTS: number;
  COORD_X: number;
  COORD_Y: number;
  ZONE: string;
  MINUTE: number;
  CONSOLE: string;
  POINTS_A: number;
  POINTS_B: number;
  UTC: string;
}

export interface Shot {
  time: number;
  gameId: string;
  team: string;
  playerId: string;
  player: string;
  x: number;
  y: number;
  zone: string;
  value: 2 | 3;
  made: boolean;
  minute: number;
  secondsLeft: number;
  scoreDiff: number;
}

export function parseClock(clock: string): number {
  const [minutes, seconds] = clock.split(':').map(Number);
  return Number.isFinite(minutes) && Number.isFinite(seconds) ? minutes * 60 + seconds : 0;
}

export function elapsedSeconds(minute: number, secondsLeft: number): number {
  const periodEnd = minute <= 40 ? Math.ceil(minute / 10) * 600 : 2400 + Math.ceil((minute - 40) / 5) * 300;
  return periodEnd - secondsLeft;
}

export function parseUtc(stamp: string): number {
  const [, year, month, day, hour, minute, second] = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(stamp) ?? [];
  return Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
}

export function toShots(gameId: string, rows: RawShotRow[]): Shot[] {
  const ordered = [...rows].sort((a, b) => a.NUM_ANOT - b.NUM_ANOT);
  const teamA = findTeamA(ordered);
  const shots: Shot[] = [];

  for (const row of ordered) {
    const team = row.TEAM.trim();
    const action = row.ID_ACTION.trim();
    if (/^[23]FG/.test(action)) {
      const lead = row.POINTS_A - row.POINTS_B;
      shots.push({
        time: parseUtc(row.UTC),
        gameId,
        team,
        playerId: row.ID_PLAYER.trim(),
        player: row.PLAYER.trim(),
        x: row.COORD_X,
        y: row.COORD_Y,
        zone: row.ZONE.trim(),
        value: action.startsWith('3') ? 3 : 2,
        made: row.POINTS > 0,
        minute: row.MINUTE,
        secondsLeft: parseClock(row.CONSOLE),
        scoreDiff: (team === teamA ? lead : -lead) - row.POINTS,
      });
    }
  }
  return shots;
}

function findTeamA(rows: RawShotRow[]): string | undefined {
  const total = (row: RawShotRow) => row.POINTS_A + row.POINTS_B;
  const first = rows
    .filter((row) => row.POINTS > 0)
    .reduce<RawShotRow | undefined>((low, row) => (low && total(low) <= total(row) ? low : row), undefined);
  if (!first) {
    return undefined;
  }
  const scorer = first.TEAM.trim();
  return first.POINTS_A > 0 ? scorer : rows.map((row) => row.TEAM.trim()).find((team) => team !== scorer);
}
