import { type RawShotRow } from '../core/shots';
import { readIndex, seasonsAfter, type GameIndex } from './games';
import { type Game } from './types';

export const SCHEDULE_PATH = '/schedule/v2/competitions';
export const SHOTS_PATH = '/shots/api/Points';

const PARALLEL_REQUESTS = 4;

export type FetchJson = (path: string) => Promise<unknown>;

export interface RowStore {
  read(key: string): Promise<RawShotRow[] | undefined>;
  write(key: string, rows: RawShotRow[]): Promise<void>;
}

export interface GameList {
  games: Game[];
  error?: Error;
}

export interface LoadedGames {
  loaded: Array<{ game: Game; rows: RawShotRow[] }>;
  error?: Error;
}

interface ScheduleClub {
  club: { code: string; name: string };
  score: number;
}

interface ScheduleGame {
  identifier: string;
  utcDate: string;
  played: boolean;
  local: ScheduleClub;
  road: ScheduleClub;
}

export class EuroLeagueApi {
  private readonly requests = new Map<string, Promise<unknown>>();

  constructor(
    private readonly fetchJson: FetchJson,
    private readonly store: RowStore,
    private readonly loadIndex: () => Promise<GameIndex>,
    private readonly now = () => new Date()
  ) {}

  async games(): Promise<GameList> {
    const listed = readIndex(await this.loadIndex());
    const recent = await Promise.allSettled(seasonsAfter(listed, this.now()).map((season) => this.schedule(season)));
    const failed = recent.find((result) => result.status === 'rejected');
    const games = [...listed, ...recent.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))];
    return { games: games.sort((a, b) => b.date.localeCompare(a.date)), error: failed?.reason };
  }

  async loadGames(games: Game[]): Promise<LoadedGames> {
    const found = new Map<string, RawShotRow[]>();
    const queue = [...games];
    let error: Error | undefined;

    const work = async () => {
      while (queue.length > 0 && !error) {
        const { id } = queue.shift()!;
        try {
          found.set(id, await this.rows(id));
        } catch (reason) {
          error ??= reason instanceof Error ? reason : new Error(String(reason));
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));

    return {
      loaded: games.filter(({ id }) => found.has(id)).map((game) => ({ game, rows: found.get(game.id)! })),
      error,
    };
  }

  private async schedule(season: string): Promise<Game[]> {
    const path = `${SCHEDULE_PATH}/${season[0]}/seasons/${season}/games`;
    const { data } = await this.once<{ data: ScheduleGame[] }>(path);
    return data.filter((game) => game.played).map(toGame);
  }

  private async rows(id: string): Promise<RawShotRow[]> {
    const [season, code] = id.split('_');
    const path = `${SHOTS_PATH}?gamecode=${code}&seasoncode=${season}`;
    const stored = await this.store.read(path);
    if (stored) {
      return stored;
    }
    const body = await this.once<{ Rows?: RawShotRow[] } | null>(path);
    if (!body?.Rows?.length) {
      throw new Error(`EuroLeague has no shot data for game ${id}.`);
    }
    await this.store.write(path, body.Rows);
    return body.Rows;
  }

  private once<T>(path: string): Promise<T> {
    const running = this.requests.get(path);
    if (running) {
      return running as Promise<T>;
    }
    const request = this.fetchJson(path).catch((reason) => {
      this.requests.delete(path);
      throw new Error(explain(reason));
    });
    this.requests.set(path, request);
    return request as Promise<T>;
  }
}

function toGame({ identifier, utcDate, local, road }: ScheduleGame): Game {
  return {
    id: identifier,
    date: utcDate,
    home: { code: local.club.code, name: local.club.name, score: local.score },
    away: { code: road.club.code, name: road.club.name, score: road.score },
  };
}

function explain(reason: unknown): string {
  const status = (reason as { status?: number } | undefined)?.status;
  if (status === 429) {
    return 'EuroLeague is limiting requests. Wait five minutes, then refresh.';
  }
  if (status === 404) {
    return 'EuroLeague has no data for this season or game.';
  }
  return status
    ? `EuroLeague answered with error ${status}. Try again later.`
    : 'Could not reach EuroLeague. Check your connection, then refresh.';
}
