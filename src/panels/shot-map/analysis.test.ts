import { toDataFrame } from '@grafana/data';
import { applyFilters, displayName, hexCells, nearestIndex, periodName, periodOf, shootingLine } from './analysis';
import { chooseLayout, courtDepth } from './layout';
import { readShots } from './readShots';
import { NO_FILTERS, type MapShot } from './types';

const shot = (changes: Partial<MapShot>): MapShot => ({
  x: 0,
  y: 0,
  value: 2,
  made: true,
  team: 'IST',
  player: 'LARKIN, SHANE',
  game: '',
  gameId: '',
  zone: '',
  ...changes,
});

describe('shot analysis', () => {
  it.each([
    [10, 'Quarter 1'],
    [11, 'Quarter 2'],
    [40, 'Quarter 4'],
    [41, 'Overtime 1'],
    [46, 'Overtime 2'],
  ])('places minute %i in %s', (minute, name) => {
    expect(periodName(periodOf(minute))).toBe(name);
  });

  it('counts made shots', () => {
    expect(shootingLine([shot({}), shot({ value: 3 }), shot({ made: false })])).toEqual({
      made: 2,
      attempts: 3,
    });
  });

  it('combines filters', () => {
    const shots = [shot({ minute: 5 }), shot({ minute: 15 }), shot({ minute: 5, team: 'TEL' })];
    expect(applyFilters(shots, { ...NO_FILTERS, team: 'IST', period: 1 })).toEqual([shots[0]]);
  });

  it('keeps every shot in the nearest hexagon', () => {
    const shots = Array.from({ length: 200 }, (_, index) =>
      shot({ x: ((index * 37) % 1400) - 700, y: ((index * 53) % 900) - 150 })
    );
    const cells = hexCells(shots, 48);
    expect(cells.reduce((total, cell) => total + cell.attempts, 0)).toBe(200);
    expect(shots.every(({ x, y }) => nearestIndex(cells, x, y, 48.01) >= 0)).toBe(true);
  });

  it('writes names in reading order', () => {
    expect(displayName("O'SHAE-SMITH, JEAN LUC")).toBe("Jean Luc O'Shae-Smith");
  });

  it('reads shots from a CSV with text values', () => {
    const frame = toDataFrame([{ x: '10', y: '20', value: '3', made: 'true' }]);
    expect(readShots([frame]).shots[0]).toMatchObject({ x: 10, y: 20, value: 3, made: true });
  });
});

describe('layout', () => {
  it('puts the numbers where they leave the court largest', () => {
    expect(chooseLayout(900, 400, 1170, true).beside).toBe(true);
    expect(chooseLayout(400, 900, 1170, true).beside).toBe(false);
  });

  it('shows more floor only when a shot needs it', () => {
    const near = courtDepth([shot({ y: 700 })]);
    expect(courtDepth([shot({ y: 1100 })])).toBeGreaterThan(near);
    expect(courtDepth([shot({ y: 2400 })])).toBe(1500);
  });
});
