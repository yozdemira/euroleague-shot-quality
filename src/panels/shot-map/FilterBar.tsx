import React from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { Combobox, RadioButtonGroup, useStyles2 } from '@grafana/ui';
import { displayName, periodName, periodOf } from './analysis';
import { type Filters, type MapShot, type View } from './types';

interface Props {
  shots: MapShot[];
  filters: Filters;
  view: View;
  onFilter: (filters: Filters) => void;
  onView: (view: View) => void;
}

const VIEWS: Array<{ label: string; value: View }> = [
  { label: 'Shots', value: 'shots' },
  { label: 'Heat map', value: 'heatmap' },
];

export function FilterBar({ shots, filters, view, onFilter, onView }: Props) {
  const styles = useStyles2(getStyles);
  const teams = unique(shots.map((shot) => shot.team));
  const players = unique(
    shots.filter((shot) => !filters.team || shot.team === filters.team).map(({ player }) => player)
  );
  const periods = unique(shots.flatMap(({ minute }) => (minute === undefined ? [] : [periodOf(minute)])));

  return (
    <div className={styles.bar}>
      <RadioButtonGroup aria-label="View" options={VIEWS} value={view} onChange={onView} />
      {teams.length > 1 && (
        <Combobox
          aria-label="Team"
          placeholder="Both teams"
          width={26}
          isClearable
          options={teams.map((value) => ({ value, label: value }))}
          value={filters.team || null}
          onChange={(option) => onFilter({ ...filters, team: option?.value ?? '', player: '' })}
        />
      )}
      {players.length > 1 && (
        <Combobox
          aria-label="Player"
          placeholder="All players"
          width={18}
          isClearable
          options={players.map((value) => ({ value, label: displayName(value) }))}
          value={filters.player || null}
          onChange={(option) => onFilter({ ...filters, player: option?.value ?? '' })}
        />
      )}
      {periods.length > 1 && (
        <Combobox
          aria-label="Period"
          placeholder="Full game"
          width={14}
          isClearable
          options={periods.map((value) => ({ value, label: periodName(value) }))}
          value={filters.period || null}
          onChange={(option) => onFilter({ ...filters, period: option?.value ?? 0 })}
        />
      )}
    </div>
  );
}

function unique<T extends string | number>(values: T[]): T[] {
  return [...new Set(values)].filter(Boolean).sort((a, b) => (a < b ? -1 : 1));
}

const getStyles = (theme: GrafanaTheme2) => ({
  bar: css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing(1) }),
});
