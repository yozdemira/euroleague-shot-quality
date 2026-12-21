import React, { useMemo, useState, type PointerEvent } from 'react';
import { css } from '@emotion/css';
import { LoadingState, type GrafanaTheme2, type PanelProps } from '@grafana/data';
import { useStyles2 } from '@grafana/ui';
import { nearestIndex } from '../shot-map/analysis';
import { Court } from '../shot-map/Court';
import { FLOORS } from '../shot-map/floors';
import { COURT_LEFT, COURT_TOP, COURT_WIDTH, courtDepth, markRadius } from '../shot-map/layout';
import { hexagon, ShotMarks } from '../shot-map/Marks';
import { readShots } from '../shot-map/readShots';
import { type Floor, type MapShot } from '../shot-map/types';
import { ChanceDetail } from './ChanceDetail';
import { FEWEST_GAMES, playerLines, shotFrom, toModelShot } from './learn';
import { PlayerTable } from './PlayerTable';
import { ReportCard } from './ReportCard';
import { useLearned } from './useLearned';

export interface ShotQualityOptions {
  historyQuery: string;
  floor: Floor;
}

type Selection = { shot: MapShot } | { x: number; y: number };

const POINTER_REACH = 30;
const MARKER_SIZE = 14;
const WIDE = 720;
const CHROME_HEIGHT = 30;
const STACKED_COURT_SHARE = 0.5;

export function ShotQualityPanel({ data, width, height, options }: PanelProps<ShotQualityOptions>) {
  const styles = useStyles2(getStyles);
  const [selection, setSelection] = useState<Selection>();

  const { watched, history } = useMemo(() => {
    const isHistory = ({ refId }: { refId?: string }) => refId === options.historyQuery;
    return {
      watched: readShots(data.series.filter((frame) => !isHistory(frame))).shots,
      history: readShots(data.series.filter(isHistory)).shots,
    };
  }, [data.series, options.historyQuery]);
  const watchedKey = useMemo(() => [...new Set(watched.map(({ gameId }) => gameId))].join(','), [watched]);
  const { learned, busy } = useLearned(history, watchedKey);
  const lines = useMemo(() => (learned ? playerLines(watched, learned.model) : []), [learned, watched]);

  const author = <p className={styles.author}>Developed by Ali Ege Yözdemir</p>;
  if (!learned) {
    const waiting = data.state === LoadingState.Loading || busy;
    return (
      <div className={styles.panel} style={{ width, height }}>
        <p className={styles.message} role="status">
          {waiting
            ? 'Learning from past games…'
            : `The model needs at least ${FEWEST_GAMES} past games. Add them as query ${options.historyQuery}.`}
        </p>
        {author}
      </div>
    );
  }

  const wide = width >= WIDE;
  const depth = courtDepth(watched);
  const roomHeight = (height - CHROME_HEIGHT) * (wide ? 1 : STACKED_COURT_SHARE);
  const scale = Math.max(0.01, Math.min((width * (wide ? 0.5 : 1)) / COURT_WIDTH, roomHeight / depth));
  const size = markRadius(MARKER_SIZE, scale);
  const colors = FLOORS[options.floor];
  const picked = selection && 'shot' in selection && !watched.includes(selection.shot) ? undefined : selection;
  const spot = picked && ('shot' in picked ? picked.shot : picked);

  const pick = ({ clientX, clientY, currentTarget }: PointerEvent<SVGSVGElement>) => {
    const matrix = currentTarget.getScreenCTM();
    if (!matrix) {
      return;
    }
    const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    const shot = watched[nearestIndex(watched, x, y, POINTER_REACH)];
    setSelection(shot ? { shot } : { x, y });
  };

  return (
    <div className={styles.panel} style={{ width, height }}>
      <div className={wide ? styles.row : styles.column}>
        <svg
          className={styles.court}
          width={COURT_WIDTH * scale}
          height={depth * scale}
          viewBox={`${COURT_LEFT} ${COURT_TOP} ${COURT_WIDTH} ${depth}`}
          role="img"
          aria-label="Half court. Click a shot, or an empty spot, to see its chance of going in."
          onPointerDown={pick}
        >
          <Court colors={colors} />
          <ShotMarks shots={watched} colors={colors} size={size} />
          {spot && (
            <path
              d={hexagon(spot.x, spot.y, size * 2.2)}
              fill="none"
              stroke={colors.lines}
              strokeWidth={9}
              pointerEvents="none"
            />
          )}
        </svg>
        <div className={styles.side}>
          <ChanceDetail
            model={learned.model}
            shot={picked && ('shot' in picked ? toModelShot(picked.shot) : shotFrom(picked.x, picked.y))}
            taken={picked && 'shot' in picked ? picked.shot : undefined}
          />
          <PlayerTable lines={lines} />
          <ReportCard report={learned.report} />
        </div>
      </div>
      {author}
    </div>
  );
}

const getStyles = (theme: GrafanaTheme2) => ({
  panel: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(1), overflow: 'hidden' }),
  row: css({ display: 'flex', gap: theme.spacing(3), flex: 1, minHeight: 0 }),
  column: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(1), flex: 1, minHeight: 0 }),
  court: css({ display: 'block', flexShrink: 0, cursor: 'crosshair' }),
  side: css({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    '& p': { margin: 0 },
  }),
  message: css({ margin: 'auto', color: theme.colors.text.secondary, textAlign: 'center' }),
  author: css({
    margin: 0,
    color: theme.colors.text.secondary,
    fontSize: theme.typography.bodySmall.fontSize,
  }),
});
