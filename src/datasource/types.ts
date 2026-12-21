import { type DataQuery } from '@grafana/schema';

export type Format = 'shots' | 'score' | 'scoreByMinute';

export interface EuroLeagueQuery extends DataQuery {
  games: string[];
  team: string;
  latest: number;
  player: string;
  format: Format;
}

export const DEFAULT_QUERY: Omit<EuroLeagueQuery, 'refId'> = {
  games: [],
  team: '',
  latest: 5,
  player: '',
  format: 'shots',
};

export interface Side {
  code: string;
  name: string;
  score: number;
}

export interface Game {
  id: string;
  date: string;
  home: Side;
  away: Side;
}
