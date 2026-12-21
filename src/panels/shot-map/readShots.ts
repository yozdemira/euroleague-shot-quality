import { type DataFrame, type Field } from '@grafana/data';
import { type MapShot } from './types';

const REQUIRED = ['x', 'y', 'value', 'made'];

export interface ReadResult {
  shots: MapShot[];
  missingColumns: string[];
}

export function readShots(frames: DataFrame[]): ReadResult {
  const usable = frames.filter((frame) => missing(frame).length === 0);
  if (frames.length > 0 && usable.length === 0) {
    return { shots: [], missingColumns: missing(frames[0]) };
  }
  return { shots: usable.flatMap(readFrame), missingColumns: [] };
}

function missing(frame: DataFrame): string[] {
  return REQUIRED.filter((name) => !frame.fields.some((field) => field.name === name));
}

function readFrame(frame: DataFrame): MapShot[] {
  const fields = new Map(frame.fields.map((field) => [field.name, field]));
  const number = (name: string, row: number) => toNumber(fields.get(name), row);
  const text = (name: string, row: number) => String(fields.get(name)?.values[row] ?? '');

  return Array.from({ length: frame.length }, (_, row) => ({
    x: number('x', row) ?? NaN,
    y: number('y', row) ?? NaN,
    value: number('value', row) ?? NaN,
    made: ['true', '1'].includes(text('made', row).toLowerCase()),
    team: text('team', row),
    player: text('player', row),
    game: text('game', row),
    gameId: text('gameId', row),
    zone: text('zone', row),
    minute: number('minute', row),
    secondsLeft: number('secondsLeft', row),
    scoreDiff: number('scoreDiff', row),
  })).filter((shot) => Number.isFinite(shot.x + shot.y + shot.value));
}

function toNumber(field: Field | undefined, row: number): number | undefined {
  const value = field?.values[row];
  return value === undefined || value === null || value === '' || Number.isNaN(Number(value))
    ? undefined
    : Number(value);
}
