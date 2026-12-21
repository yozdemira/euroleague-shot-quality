import { type MapShot } from './types';

export const COURT_LEFT = -800;
export const COURT_TOP = -207.5;
export const COURT_WIDTH = 1600;
export const DEEPEST_VISIBLE = 1292.5;
export const READOUT_WIDTH = 212;

const SHALLOWEST_VIEW = 960;
const ROOM_BEHIND_SHOT = 50;
const READOUT_HEIGHT = 128;
const STACKED_READOUT = { below: 460, height: 230 };
const GAP = 16;
const FOOTER_HEIGHT = 26;
const FILTER_ROW_HEIGHT = 40;
const FILTERS_WIDTH = 780;
const SMALLEST_MARK = 4;

export interface Layout {
  beside: boolean;
  courtHeight: number;
  scale: number;
}

export function courtDepth(shots: MapShot[]): number {
  const deepest = shots.reduce((depth, shot) => Math.max(depth, shot.y + ROOM_BEHIND_SHOT), SHALLOWEST_VIEW);
  return Math.min(deepest, DEEPEST_VISIBLE) - COURT_TOP;
}

export function chooseLayout(width: number, height: number, depth: number, showFilters: boolean): Layout {
  const filterRows = showFilters ? Math.ceil(FILTERS_WIDTH / Math.max(width, 1)) : 0;
  const room = Math.max(0, height - FOOTER_HEIGHT - filterRows * FILTER_ROW_HEIGHT);
  const scaleFor = (w: number, h: number) => Math.max(0.01, Math.min(w / COURT_WIDTH, h / depth));

  const besideScale = scaleFor(width - READOUT_WIDTH - GAP, room);
  const readoutHeight = width < STACKED_READOUT.below ? STACKED_READOUT.height : READOUT_HEIGHT;
  const belowScale = scaleFor(width, room - readoutHeight);
  const beside = besideScale >= belowScale;
  const scale = beside ? besideScale : belowScale;
  return { beside, scale, courtHeight: scale * depth };
}

export function markRadius(size: number, scale: number): number {
  return Math.max(size, SMALLEST_MARK / scale);
}
