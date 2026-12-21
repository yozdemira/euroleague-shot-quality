export type View = 'shots' | 'heatmap';
export type Floor = 'maple' | 'walnut';

export interface ShotMapOptions {
  view: View;
  floor: Floor;
  markerSize: number;
  showFilters: boolean;
}

export interface MapShot {
  x: number;
  y: number;
  value: number;
  made: boolean;
  team: string;
  player: string;
  game: string;
  gameId: string;
  zone: string;
  minute?: number;
  secondsLeft?: number;
  scoreDiff?: number;
}

export interface Filters {
  team: string;
  player: string;
  period: number;
}

export const NO_FILTERS: Filters = { team: '', player: '', period: 0 };
