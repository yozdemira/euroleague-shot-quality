import { type Filters, type MapShot } from './types';

interface Point {
  x: number;
  y: number;
}

export interface ShootingLine {
  made: number;
  attempts: number;
}

export interface HexCell extends ShootingLine, Point {}

export function periodOf(minute: number): number {
  return minute <= 40 ? Math.ceil(minute / 10) : 4 + Math.ceil((minute - 40) / 5);
}

export function periodName(period: number): string {
  return period <= 4 ? `Quarter ${period}` : `Overtime ${period - 4}`;
}

export function applyFilters(shots: MapShot[], { team, player, period }: Filters): MapShot[] {
  return shots.filter(
    (shot) =>
      (!team || shot.team === team) &&
      (!player || shot.player === player) &&
      (!period || (shot.minute !== undefined && periodOf(shot.minute) === period))
  );
}

export function shootingLine(shots: MapShot[]): ShootingLine {
  return { made: shots.filter((shot) => shot.made).length, attempts: shots.length };
}

export function hexCells(shots: MapShot[], radius: number): HexCell[] {
  const width = Math.sqrt(3) * radius;
  const rowHeight = 1.5 * radius;
  const cells = new Map<string, HexCell>();

  for (const shot of shots) {
    const above = Math.floor(shot.y / rowHeight);
    const [center] = [above, above + 1]
      .map((row) => {
        const shift = row % 2 === 0 ? 0 : width / 2;
        return { x: Math.round((shot.x - shift) / width) * width + shift, y: row * rowHeight };
      })
      .sort((a, b) => distance(a, shot) - distance(b, shot));
    const key = `${center.x.toFixed(1)}|${center.y.toFixed(1)}`;
    const cell = cells.get(key) ?? { ...center, made: 0, attempts: 0 };
    cell.attempts++;
    cell.made += shot.made ? 1 : 0;
    cells.set(key, cell);
  }
  return [...cells.values()];
}

export function nearestIndex(items: Point[], x: number, y: number, reach: number): number {
  let best = -1;
  let bestDistance = reach;
  items.forEach((item, index) => {
    const gap = distance(item, { x, y });
    if (gap < bestDistance) {
      best = index;
      bestDistance = gap;
    }
  });
  return best;
}

export function displayName(player: string): string {
  const [last, first] = player.split(',').map((part) => titleCase(part.trim()));
  return first ? `${first} ${last}` : last;
}

export function percent(made: number, attempts: number): string {
  return attempts === 0 ? '–' : `${Math.round((100 * made) / attempts)}%`;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function titleCase(text: string): string {
  return text.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
}
