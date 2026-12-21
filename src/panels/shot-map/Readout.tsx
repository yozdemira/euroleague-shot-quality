import React from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { useStyles2 } from '@grafana/ui';
import { displayName, percent, periodName, periodOf, shootingLine, type HexCell } from './analysis';
import { type FloorColors } from './floors';
import { DEEPEST_VISIBLE, READOUT_WIDTH } from './layout';
import { HEAT_LABELS, hexagon, ShotMark } from './Marks';
import { type MapShot, type View } from './types';

export type Selection = { kind: 'shot'; shot: MapShot } | { kind: 'cell'; cell: HexCell };

interface Props {
  shots: MapShot[];
  selection?: Selection;
  manyGames: boolean;
  view: View;
  colors: FloorColors;
  beside: boolean;
}

export function Readout({ shots, selection, manyGames, view, colors, beside }: Props) {
  const styles = useStyles2(getStyles);
  const rows = [
    { label: 'Twos', shots: shots.filter((shot) => shot.value === 2) },
    { label: 'Threes', shots: shots.filter((shot) => shot.value === 3) },
    { label: 'Total', shots },
  ];

  const tooDeep = shots.filter((shot) => shot.y > DEEPEST_VISIBLE).length;

  return (
    <div className={beside ? styles.beside : styles.below}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Shots</th>
            <th scope="col">Made</th>
            <th scope="col">%</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const { made, attempts } = shootingLine(row.shots);
            return (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{`${made}/${attempts}`}</td>
                <td>{percent(made, attempts)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className={styles.side}>
        <Legend view={view} colors={colors} />
        <div aria-live="polite" className={styles.detail}>
          {selection ? (
            <Detail selection={selection} showGame={manyGames} />
          ) : (
            <p>{view === 'shots' ? 'Click a shot for details.' : 'Click a hexagon for details.'}</p>
          )}
        </div>
        {tooDeep > 0 && <p className={styles.note}>{`Not drawn: ${tooDeep} from beyond half court`}</p>}
      </div>
    </div>
  );
}

function Detail({ selection, showGame }: { selection: Selection; showGame: boolean }) {
  const styles = useStyles2(getStyles);
  if (selection.kind === 'cell') {
    const { made, attempts } = selection.cell;
    return (
      <>
        <p className={styles.headline}>{`${percent(made, attempts)} from this spot`}</p>
        <p>{`${made} made of ${attempts}`}</p>
      </>
    );
  }
  const { made, value, x, y, player, team, minute, secondsLeft, scoreDiff, game } = selection.shot;
  const meters = (Math.hypot(x, y) / 100).toFixed(1);
  return (
    <>
      <p className={styles.headline}>
        {`${made ? 'Made' : 'Missed'} ${value === 3 ? 'three' : 'two'} from ${meters} m`}
      </p>
      {player && <p>{team ? `${displayName(player)}, ${team}` : displayName(player)}</p>}
      {minute !== undefined && secondsLeft !== undefined && (
        <p>
          {[`${periodName(periodOf(minute))}, ${clock(secondsLeft)} left`, situation(scoreDiff)]
            .filter(Boolean)
            .join(', ')}
        </p>
      )}
      {showGame && game && <p>{game}</p>}
    </>
  );
}

function Legend({ view, colors }: { view: View; colors: FloorColors }) {
  const styles = useStyles2(getStyles);
  const items =
    view === 'shots'
      ? [true, false].map((made) => ({
          label: made ? 'Made' : 'Missed',
          mark: <ShotMark shot={{ x: 0, y: 0, made }} colors={colors} size={7} />,
        }))
      : HEAT_LABELS.map((label, step) => ({
          label,
          mark: <path d={hexagon(0, 0, 9)} fill={colors.heat[step]} stroke={colors.halo} />,
        }));

  return (
    <div>
      <ul className={styles.legend}>
        {items.map(({ label, mark }) => (
          <li key={label}>
            <svg width={22} height={22} viewBox="-11 -11 22 22" aria-hidden>
              <rect x={-11} y={-11} width={22} height={22} rx={3} fill={colors.planks[0]} />
              {mark}
            </svg>
            {label}
          </li>
        ))}
      </ul>
      {view === 'heatmap' && <p className={styles.note}>Bigger hexagons mean more shots.</p>}
    </div>
  );
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function situation(lead?: number): string {
  if (lead === undefined) {
    return '';
  }
  if (lead === 0) {
    return 'tied';
  }
  return lead > 0 ? `up by ${lead}` : `down by ${-lead}`;
}

const getStyles = (theme: GrafanaTheme2) => {
  const base = {
    display: 'flex',
    gap: theme.spacing(2),
    fontSize: theme.typography.bodySmall.fontSize,
    minWidth: 0,
    '& p': { margin: 0 },
  } as const;

  return {
    beside: css({ ...base, flexDirection: 'column', width: READOUT_WIDTH, flexShrink: 0, overflowY: 'auto' }),
    below: css({
      ...base,
      flex: 1,
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignContent: 'flex-start',
      rowGap: theme.spacing(1),
      minHeight: 0,
      overflowY: 'auto',
    }),
    side: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(1), flex: '1 1 240px', maxWidth: 340 }),
    table: css({
      fontVariantNumeric: 'tabular-nums',
      '& th, & td': { padding: theme.spacing(0.5, 1, 0.5, 0), textAlign: 'right', fontWeight: 'normal' },
      '& th:first-child': { textAlign: 'left' },
      '& thead th': { color: theme.colors.text.secondary },
      '& tbody tr:last-child > *': {
        borderTop: `1px solid ${theme.colors.border.medium}`,
        fontWeight: theme.typography.fontWeightMedium,
      },
    }),
    legend: css({
      display: 'flex',
      flexWrap: 'wrap',
      gap: theme.spacing(0.5, 1.5),
      listStyle: 'none',
      '& li': { display: 'flex', alignItems: 'center', gap: theme.spacing(0.75) },
    }),
    note: css({ color: theme.colors.text.secondary }),
    detail: css({ color: theme.colors.text.secondary }),
    headline: css({ ...theme.typography.h5, color: theme.colors.text.primary }),
  };
};
