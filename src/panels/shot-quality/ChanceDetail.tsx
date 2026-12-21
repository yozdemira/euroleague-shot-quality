import React from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { useStyles2 } from '@grafana/ui';
import { type ModelShot, type ShotModel } from '../../core/model';
import { displayName } from '../shot-map/analysis';
import { type MapShot } from '../shot-map/types';
import { explain } from './learn';

interface Props {
  model: ShotModel;
  shot?: ModelShot;
  taken?: MapShot;
}

export function ChanceDetail({ model, shot, taken }: Props) {
  const styles = useStyles2(getStyles);
  if (!shot) {
    return (
      <div className={styles.detail}>
        <p className={styles.headline}>What if from here?</p>
        <p>Click a shot, or any empty spot on the court, to see its chance of going in.</p>
      </div>
    );
  }
  const chance = model.predict(shot);
  const meters = (Math.hypot(shot.x, shot.y) / 100).toFixed(1);
  const kind = `${shot.value === 3 ? 'Three' : 'Two'} from ${meters} m`;

  return (
    <div className={styles.detail} aria-live="polite">
      <p
        className={styles.headline}
      >{`${Math.round(100 * chance)}% chance, worth ${(chance * shot.value).toFixed(2)} points`}</p>
      <p>{taken ? `${displayName(taken.player)}: ${kind.toLowerCase()}, ${taken.made ? 'made' : 'missed'}` : kind}</p>
      <p>
        {taken
          ? explain(model, shot)
              .map(({ label, points }) => `${label} ${signed(points, 1)} pp`)
              .join(', ')
          : 'For an average player, tied game, five minutes left in the quarter.'}
      </p>
    </div>
  );
}

export function signed(value: number, digits: number): string {
  const text = Math.abs(value).toFixed(digits);
  if (Number(text) === 0) {
    return text;
  }
  return `${value > 0 ? '+' : '−'}${text}`;
}

const getStyles = (theme: GrafanaTheme2) => ({
  detail: css({ color: theme.colors.text.secondary, minHeight: 68 }),
  headline: css({ ...theme.typography.h5, color: theme.colors.text.primary }),
});
