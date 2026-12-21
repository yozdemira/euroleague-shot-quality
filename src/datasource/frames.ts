import { createDataFrame, FieldType, type DataFrame } from '@grafana/data';
import { elapsedSeconds, parseClock, parseUtc, type RawShotRow, type Shot } from '../core/shots';
import { scoreLine } from './games';
import { type Game } from './types';

export function shotsFrame(refId: string, shots: Shot[], games: Game[]): DataFrame {
  const labels = new Map(games.map((game) => [game.id, scoreLine(game)]));
  const teamNames = new Map(
    games.flatMap(({ id, home, away }) => [home, away].map(({ code, name }) => [`${id} ${code}`, name]))
  );
  const column = <K extends keyof Shot>(name: K, type: FieldType) => ({
    name,
    type,
    values: shots.map((shot) => shot[name]),
  });

  return createDataFrame({
    refId,
    name: 'Shots',
    fields: [
      column('time', FieldType.time),
      { name: 'game', type: FieldType.string, values: shots.map((shot) => labels.get(shot.gameId)) },
      column('gameId', FieldType.string),
      {
        name: 'team',
        type: FieldType.string,
        values: shots.map(({ gameId, team }) => teamNames.get(`${gameId} ${team}`) ?? team),
      },
      column('playerId', FieldType.string),
      column('player', FieldType.string),
      column('x', FieldType.number),
      column('y', FieldType.number),
      column('zone', FieldType.string),
      column('value', FieldType.number),
      column('made', FieldType.boolean),
      column('minute', FieldType.number),
      column('secondsLeft', FieldType.number),
      column('scoreDiff', FieldType.number),
    ],
  });
}

export function scoreFrame(refId: string, game: Game, rows: RawShotRow[], byMinute: boolean): DataFrame {
  const position = (row: RawShotRow) =>
    byMinute ? elapsedSeconds(row.MINUTE, parseClock(row.CONSOLE)) / 60 : parseUtc(row.UTC);
  const baskets = rows
    .filter((row) => row.POINTS > 0)
    .map((row) => ({ at: position(row), team: row.TEAM.trim(), points: row.POINTS }))
    .sort((a, b) => a.at - b.at);

  const score = { home: 0, away: 0 };
  const steps = new Map<number, typeof score>(byMinute ? [[0, { ...score }]] : []);
  for (const { at, team, points } of baskets) {
    score[team === game.home.code ? 'home' : 'away'] += points;
    steps.set(at, { ...score });
  }

  const totals = [...steps.values()];
  return createDataFrame({
    refId,
    name: scoreLine(game),
    fields: [
      byMinute
        ? { name: 'minute', type: FieldType.number, values: [...steps.keys()], config: { displayName: 'Minute' } }
        : { name: 'time', type: FieldType.time, values: [...steps.keys()] },
      { name: game.home.name, type: FieldType.number, values: totals.map(({ home }) => home) },
      { name: game.away.name, type: FieldType.number, values: totals.map(({ away }) => away) },
    ],
  });
}

export function matchesOfficialScore({ home, away }: Game, rows: RawShotRow[]): boolean {
  return [home, away].every(({ code, score }) => {
    const points = rows.filter((row) => row.TEAM.trim() === code).reduce((total, row) => total + row.POINTS, 0);
    return points === score;
  });
}
