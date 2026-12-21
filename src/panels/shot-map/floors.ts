import { type Floor } from './types';

export interface FloorColors {
  planks: [string, string, string];
  seam: string;
  key: string;
  lines: string;
  rim: string;
  made: string;
  missed: string;
  halo: string;
  heat: [string, string, string, string];
}

export const FLOORS: Record<Floor, FloorColors> = {
  maple: {
    planks: ['#E6C392', '#E2BD8A', '#EAC99B'],
    seam: '#CFA671',
    key: '#D9AC74',
    lines: '#FFFAF0',
    rim: '#C2410C',
    made: '#12568F',
    missed: '#A8201A',
    halo: '#FFFAF0',
    heat: ['#E4EEF6', '#9DC3E0', '#4586B8', '#0E3F6B'],
  },
  walnut: {
    planks: ['#5A3B27', '#553724', '#60402B'],
    seam: '#432A1A',
    key: '#472C1C',
    lines: '#D9C7B2',
    rim: '#F59E62',
    made: '#4FA3DC',
    missed: '#E87559',
    halo: '#2A190F',
    heat: ['#1B3347', '#2F6C9C', '#6DB1E0', '#D6ECFB'],
  },
};
