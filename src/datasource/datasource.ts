import {
  DataSourceApi,
  type DataFrame,
  type DataQueryRequest,
  type DataQueryResponse,
  type DataSourceInstanceSettings,
  type MetricFindValue,
  type QueryResultMetaNotice,
  type ScopedVars,
  type TestDataSourceResponse,
} from '@grafana/data';
import { getBackendSrv, getTemplateSrv } from '@grafana/runtime';
import { lastValueFrom } from 'rxjs';
import { cleanShots } from '../core/quality';
import { EuroLeagueApi, type FetchJson } from './api';
import { matchesOfficialScore, scoreFrame, shotsFrame } from './frames';
import { gameDetails, hasTeam, matchesSearch, scoreLine, type GameIndex } from './games';
import { browserStore } from './store';
import { DEFAULT_QUERY, type EuroLeagueQuery, type Game } from './types';

function fetchThrough(proxyUrl = ''): FetchJson {
  return async (path) => {
    const response = await lastValueFrom(getBackendSrv().fetch({ url: proxyUrl + path, showErrorAlert: false }));
    return response.data;
  };
}

function indexLoader(pluginUrl: string): () => Promise<GameIndex> {
  let index: Promise<GameIndex> | undefined;
  return () => (index ??= getBackendSrv().get(`${pluginUrl}/gameIndex.json`));
}

export class EuroLeagueDataSource extends DataSourceApi<EuroLeagueQuery> {
  constructor(
    settings: DataSourceInstanceSettings,
    readonly api = new EuroLeagueApi(fetchThrough(settings.url), browserStore, indexLoader(settings.meta?.baseUrl))
  ) {
    super(settings);
  }

  getDefaultQuery(): Partial<EuroLeagueQuery> {
    return DEFAULT_QUERY;
  }

  async query(request: DataQueryRequest<EuroLeagueQuery>): Promise<DataQueryResponse> {
    const targets = request.targets.filter((target) => !target.hide);
    const frames = await Promise.all(targets.map((target) => this.run(target, request.scopedVars)));
    return { data: frames.flat() };
  }

  async metricFindQuery(query: unknown): Promise<MetricFindValue[]> {
    const search = typeof query === 'string' ? query : '';
    const { games } = await this.api.games();
    return games
      .filter((game) => matchesSearch(game, search))
      .map((game) => ({ text: `${scoreLine(game)} (${gameDetails(game)})`, value: game.id }));
  }

  async testDatasource(): Promise<TestDataSourceResponse> {
    const { games, error } = await this.api.games();
    return error
      ? { status: 'error', message: error.message }
      : { status: 'success', message: `Connected. ${games.length} games available.` };
  }

  private async run(target: EuroLeagueQuery, scopedVars: ScopedVars): Promise<DataFrame[]> {
    const fill = (text: string) => getTemplateSrv().replace(text, scopedVars, 'csv').trim();
    const query = { ...DEFAULT_QUERY, ...target };
    const team = fill(query.team);
    const player = fill(query.player).toLowerCase();
    const wanted = query.games.flatMap((id) => fill(id).split(',')).filter(Boolean);

    const list = await this.api.games();
    const games = pickGames(list.games, { team, latest: query.latest, games: wanted });
    const notices: QueryResultMetaNotice[] = [];
    if (list.error && (wanted.length === 0 || games.length < wanted.length)) {
      notices.push({ severity: 'warning', text: `This season's games are missing. ${list.error.message}` });
    }

    const { loaded, error } = await this.api.loadGames(games);
    if (error && loaded.length === 0) {
      throw error;
    }
    if (error) {
      notices.push({ severity: 'warning', text: `Loaded ${loaded.length} of ${games.length} games. ${error.message}` });
    }
    const verified = loaded.filter(({ game, rows }) => matchesOfficialScore(game, rows));
    if (verified.length < loaded.length) {
      notices.push({
        severity: 'warning',
        text: `Games left out because they do not match the official score: ${loaded.length - verified.length}.`,
      });
    }

    if (query.format !== 'shots') {
      const byMinute = query.format === 'scoreByMinute';
      const frames = verified.map(({ game, rows }) => scoreFrame(query.refId, game, rows, byMinute));
      return withNotices(frames, notices);
    }

    const results = verified.map(({ game, rows }) => cleanShots(game.id, rows));
    const rejected = results.reduce((total, result) => total + result.rejected.length, 0);
    if (rejected > 0) {
      notices.push({ severity: 'info', text: `Shots left out because they could not be verified: ${rejected}.` });
    }
    const shots = results
      .flatMap((result) => result.shots)
      .filter((shot) => !team || shot.team === team)
      .filter((shot) => shot.player.toLowerCase().includes(player));
    const frame = shotsFrame(query.refId, shots, games);
    return withNotices([frame], notices);
  }
}

export function pickGames(games: Game[], query: Pick<EuroLeagueQuery, 'team' | 'games' | 'latest'>): Game[] {
  if (query.games.length > 0) {
    const wanted = new Set(query.games);
    return games.filter((game) => wanted.has(game.id));
  }
  return games.filter((game) => !query.team || hasTeam(game, query.team)).slice(0, query.latest);
}

function withNotices(frames: DataFrame[], notices: QueryResultMetaNotice[]): DataFrame[] {
  return frames.map((frame, index) => (index === 0 ? { ...frame, meta: { ...frame.meta, notices } } : frame));
}
