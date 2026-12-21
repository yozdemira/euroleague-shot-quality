import React from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { useStyles2 } from '@grafana/ui';
import { displayName } from '../shot-map/analysis';
import { signed } from './ChanceDetail';
import { type PlayerLine } from './learn';

export function PlayerTable({ lines }: { lines: PlayerLine[] }) {
  const styles = useStyles2(getStyles);
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Player</th>
            <th scope="col">Shots</th>
            <th scope="col">Points</th>
            <th scope="col">Expected</th>
            <th scope="col">Difference</th>
          </tr>
        </thead>
        <tbody>
          {lines.map(({ player, team, attempts, points, expected }) => (
            <tr key={`${team}|${player}`}>
              <th scope="row" title={team}>
                {displayName(player)}
              </th>
              <td>{attempts}</td>
              <td>{points}</td>
              <td>{expected.toFixed(1)}</td>
              <td>{signed(points - expected, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const getStyles = (theme: GrafanaTheme2) => ({
  scroll: css({ flex: 1, minHeight: 0, overflowY: 'auto' }),
  table: css({
    width: '100%',
    fontSize: theme.typography.bodySmall.fontSize,
    fontVariantNumeric: 'tabular-nums',
    '& th, & td': { padding: theme.spacing(0.5, 1, 0.5, 0), textAlign: 'right', fontWeight: 'normal' },
    '& th:first-child': { textAlign: 'left' },
    '& thead th': {
      position: 'sticky',
      top: 0,
      color: theme.colors.text.secondary,
      background: theme.colors.background.primary,
    },
    '& td:last-child': { fontWeight: theme.typography.fontWeightMedium },
  }),
});
