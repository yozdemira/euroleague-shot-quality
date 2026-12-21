import { PanelPlugin } from '@grafana/data';
import { ShotMapPanel } from './ShotMapPanel';
import { type ShotMapOptions } from './types';

export const plugin = new PanelPlugin<ShotMapOptions>(ShotMapPanel).setPanelOptions((builder) =>
  builder
    .addRadio({
      path: 'view',
      name: 'View',
      defaultValue: 'shots',
      settings: {
        options: [
          { value: 'shots', label: 'Shots' },
          { value: 'heatmap', label: 'Heat map' },
        ],
      },
    })
    .addRadio({
      path: 'floor',
      name: 'Floor',
      description: 'The wood the court is drawn on',
      defaultValue: 'maple',
      settings: {
        options: [
          { value: 'maple', label: 'Maple' },
          { value: 'walnut', label: 'Dark walnut' },
        ],
      },
    })
    .addSliderInput({
      path: 'markerSize',
      name: 'Marker size',
      defaultValue: 14,
      settings: { min: 8, max: 26, step: 1 },
      showIf: ({ view }) => view === 'shots',
    })
    .addBooleanSwitch({ path: 'showFilters', name: 'Show filters', defaultValue: true })
);
