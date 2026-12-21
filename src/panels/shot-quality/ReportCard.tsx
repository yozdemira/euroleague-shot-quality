import React from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { useStyles2 } from '@grafana/ui';
import { type Report } from './learn';

export function ReportCard({ report }: { report: Report }) {
  const styles = useStyles2(getStyles);
  const { trainGames, testGames, trainShots, modelError, zoneError } = report;
  const better = modelError < zoneError;
  return (
    <p className={styles.card}>
      {`Trained in this browser on ${trainShots.toLocaleString('en-US')} shots from ${trainGames} games. `}
      {`On ${testGames} other games its error was ${modelError.toFixed(3)}, ${better ? 'better' : 'not better'} than `}
      {`zone percentages (${zoneError.toFixed(3)}). Lower is better.`}
    </p>
  );
}

const getStyles = (theme: GrafanaTheme2) => ({
  card: css({ color: theme.colors.text.secondary, fontSize: theme.typography.bodySmall.fontSize }),
});
