import { PanelPlugin } from '@grafana/data';
import { ShotQualityPanel, type ShotQualityOptions } from './ShotQualityPanel';

export const plugin = new PanelPlugin<ShotQualityOptions>(ShotQualityPanel).setPanelOptions((builder) =>
  builder
    .addTextInput({
      path: 'historyQuery',
      name: 'Training query',
      description: 'The letter of the query with past games. The other queries are rated.',
      defaultValue: 'B',
    })
    .addRadio({
      path: 'floor',
      name: 'Floor',
      defaultValue: 'maple',
      settings: {
        options: [
          { value: 'maple', label: 'Maple' },
          { value: 'walnut', label: 'Dark walnut' },
        ],
      },
    })
);
