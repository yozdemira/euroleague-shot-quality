import { type DataQueryRequest, type DataSourceInstanceSettings } from '@grafana/data';
import { type RawShotRow } from '../core/shots';
import { EuroLeagueApi, type FetchJson, type RowStore, SHOTS_PATH } from './api';
import { EuroLeagueDataSource, pickGames } from './datasource';
import { matchesSearch, readIndex, seasonsAfter, type GameIndex } from './games';
import { DEFAULT_QUERY, type EuroLeagueQuery } from './types';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  getTemplateSrv: () => ({ replace: (text: string) => text.replace('$team', 'IST').replace('$game', 'E2025_1') }),
}));

const index: GameIndex = {
  teams: [
    ['IST', 'Efes'],
    ['TEL', 'Maccabi'],
    ['ULK', 'Fenerbahce'],
  ],
  games: [['E2025_1', '2025-09-30T17:45:00Z', 0, 2, 1, 3]],
};

const club = (code: string, name: string, score: number) => ({ club: { code, name }, score });

const schedule = {
  data: [
    {
      identifier: 'E2026_2',
      utcDate: '2026-10-02T17:45:00Z',
      played: true,
      local: club('ULK', 'Fenerbahce', 2),
      road: club('IST', 'Efes', 3),
    },
    {
      identifier: 'E2026_3',
      utcDate: '2026-10-09T17:45:00Z',
      played: false,
      local: club('IST', 'Efes', 0),
      road: club('ULK', 'Fenerbahce', 0),
    },
  ],
};

const basket = (changes: Partial<RawShotRow>): RawShotRow => ({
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
  UTC: '20250930174600',
  ...changes,
});

const three = {
  NUM_ANOT: 2,
  ID_PLAYER: 'P2',
  PLAYER: 'HOARD, JAYLEN',
  ID_ACTION: '3FGM',
  POINTS: 3,
  COORD_Y: 700,
  CONSOLE: '09:00',
  POINTS_B: 3,
  UTC: '20250930174700',
};

const rowsByGame: Record<string, RawShotRow[]> = {
  '1': [basket({}), basket({ ...three, TEAM: 'TEL' })],
  '2': [basket({ TEAM: 'ULK' }), basket({ ...three, TEAM: 'IST' })],
};

function respond(path: string): Promise<unknown> {
  if (path.startsWith(SHOTS_PATH)) {
    return Promise.resolve({ Rows: rowsByGame[new URLSearchParams(path.split('?')[1]).get('gamecode')!] });
  }
  return Promise.resolve(path.includes('E2026') ? schedule : { data: [] });
}

const emptyStore: RowStore = { read: async () => undefined, write: async () => undefined };

const createDataSource = (fetchJson: FetchJson = respond, store = emptyStore) =>
  new EuroLeagueDataSource(
    {} as DataSourceInstanceSettings,
    new EuroLeagueApi(
      fetchJson,
      store,
      async () => index,
      () => new Date('2026-12-20')
    )
  );

function setup(fetchJson?: FetchJson, store?: RowStore) {
  const datasource = createDataSource(fetchJson, store);
  return async (changes: Partial<EuroLeagueQuery>) => {
    const target = { ...DEFAULT_QUERY, refId: 'A', ...changes };
    const response = await datasource.query({ targets: [target] } as unknown as DataQueryRequest<EuroLeagueQuery>);
    return response.data;
  };
}

const values = (frame: { fields: Array<{ name: string; values: unknown[] }> }, name: string) =>
  frame.fields.find((field) => field.name === name)?.values;

describe('EuroLeagueDataSource', () => {
  it('returns shots from played games', async () => {
    const [frame] = await setup()({});
    expect(values(frame, 'team')).toEqual(['Fenerbahce', 'Efes', 'Efes', 'Maccabi']);
    expect(values(frame, 'time')?.[0]).toBe(Date.UTC(2025, 8, 30, 17, 46));
  });

  it('filters by team variable and player', async () => {
    const run = setup();
    expect(values((await run({ team: '$team' }))[0], 'team')).toEqual(['Efes', 'Efes']);
    expect(values((await run({ player: 'larkin' }))[0], 'team')).toEqual(['Fenerbahce', 'Efes']);
  });

  it('builds the running score by minute', async () => {
    const [frame] = await setup()({ games: ['$game'], format: 'scoreByMinute' });
    expect(values(frame, 'minute')).toEqual([0, 0.5, 1]);
    expect(values(frame, 'Maccabi')).toEqual([0, 0, 3]);
  });

  it('builds the running score over time', async () => {
    const [frame] = await setup()({ games: ['$game'], format: 'score' });
    expect(values(frame, 'Efes')).toEqual([2, 2]);
    expect(values(frame, 'Maccabi')).toEqual([0, 3]);
  });

  it('leaves out a game that does not match the official score', async () => {
    const wrong: FetchJson = (url) =>
      url.includes('gamecode=1&') ? Promise.resolve({ Rows: [basket({})] }) : respond(url);
    const [frame] = await setup(wrong)({});
    expect(frame.length).toBe(2);
    expect(frame.meta.notices[0].text).toContain('official score');
  });

  it('keeps the loaded games when EuroLeague starts limiting requests', async () => {
    const limited: FetchJson = (url) => (url.includes('gamecode=1&') ? Promise.reject({ status: 429 }) : respond(url));
    const [frame] = await setup(limited)({});
    expect(frame.length).toBe(2);
    expect(frame.meta.notices[0].text).toContain('Loaded 1 of 2 games. EuroLeague is limiting requests');
  });

  it('still shows older games when the current season cannot be loaded', async () => {
    const offline: FetchJson = (path) => (path.startsWith(SHOTS_PATH) ? respond(path) : Promise.reject({}));
    const [frame] = await setup(offline)({});
    expect(frame.length).toBe(2);
    expect(frame.meta.notices[0].text).toContain('games are missing');
  });

  it('explains when EuroLeague cannot be reached', async () => {
    await expect(setup(() => Promise.reject(new TypeError('Failed to fetch')))({})).rejects.toThrow(
      'Could not reach EuroLeague'
    );
  });

  it('does not download a stored game again', async () => {
    const fetchJson = jest.fn(respond);
    const store: RowStore = { read: async () => rowsByGame['1'], write: async () => undefined };
    await setup(fetchJson, store)({ games: ['$game'] });
    expect(fetchJson).not.toHaveBeenCalledWith(expect.stringContaining(SHOTS_PATH));
  });
});

describe('game variable', () => {
  it.each([
    ['an empty search', '', 2],
    ['the object Grafana sends for an empty search', { refId: 'game' }, 2],
    ['a team', 'maccabi', 1],
  ])('lists games for %s', async (_, search, count) => {
    expect(await createDataSource().metricFindQuery(search)).toHaveLength(count);
  });
});

describe('game list', () => {
  const games = readIndex(index);

  it('finds games by any words of the teams, date or competition', () => {
    expect(matchesSearch(games[0], 'maccabi efes sep 2025')).toBe(true);
    expect(matchesSearch(games[0], 'efes eurocup')).toBe(false);
  });

  it('asks only for seasons that are not listed yet', () => {
    expect(seasonsAfter(games, new Date('2026-12-20'))).toEqual(['E2026', 'U2026']);
    expect(seasonsAfter(games, new Date('2026-05-20'))).toEqual([]);
  });

  it('takes the latest games of a team', () => {
    expect(pickGames(games, { team: 'IST', games: [], latest: 1 })).toHaveLength(1);
    expect(pickGames(games, { team: 'ULK', games: [], latest: 1 })).toHaveLength(0);
  });
});
