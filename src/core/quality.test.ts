import { cleanShots } from './quality';
import { toShots, type RawShotRow } from './shots';

const row = (changes: Partial<RawShotRow>): RawShotRow => ({
  NUM_ANOT: 1,
  TEAM: 'IST       ',
  ID_PLAYER: 'P1',
  PLAYER: 'LARKIN, SHANE',
  ID_ACTION: '2FGM',
  POINTS: 2,
  COORD_X: 100,
  COORD_Y: 100,
  ZONE: 'C',
  MINUTE: 1,
  CONSOLE: '09:30',
  POINTS_A: 2,
  POINTS_B: 0,
  UTC: '20250930174549',
  ...changes,
});

const miss = { ID_ACTION: '2FGA', POINTS: 0, CONSOLE: '09:00', NUM_ANOT: 2 };

describe('toShots', () => {
  it('stores the lead from before the shot, seen from the shooting team', () => {
    const reply = row({ NUM_ANOT: 2, TEAM: 'TEL', CONSOLE: '09:00', ID_ACTION: '3FGM', POINTS: 3, POINTS_B: 3 });
    expect(toShots('1', [row({}), reply]).map((shot) => shot.scoreDiff)).toEqual([0, -2]);
  });

  it('leaves free throws out', () => {
    expect(toShots('1', [row({ ID_ACTION: 'FTM', POINTS: 1, POINTS_A: 1 })])).toHaveLength(0);
  });
});

describe('cleanShots', () => {
  const problems = (rows: RawShotRow[]) => cleanShots('1', rows).rejected.map((entry) => entry.problem);

  it('keeps shots that agree with the score', () => {
    expect(cleanShots('1', [row({}), row(miss)]).shots).toHaveLength(2);
  });

  it('accepts either order for two baskets in the same second', () => {
    const second = row({ NUM_ANOT: 2, TEAM: 'TEL', ID_PLAYER: 'P2', POINTS_B: 2 });
    expect(problems([row({}), second])).toEqual([]);
  });

  it.each([
    ['no location', { COORD_X: -1, COORD_Y: -1 }],
    ['off court', { COORD_X: 900 }],
    ['line mismatch', { ID_ACTION: '3FGA' }],
    ['score mismatch', { POINTS_A: 7 }],
  ])('rejects a shot with %s', (problem, changes) => {
    expect(problems([row({}), row({ ...miss, ...changes })])).toEqual([problem]);
  });

  it('rejects the second copy of a shot', () => {
    expect(problems([row({}), row(miss), row({ ...miss, NUM_ANOT: 3 })])).toEqual(['duplicate']);
  });
});
