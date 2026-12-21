import React, { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2, type PanelProps } from '@grafana/data';
import { Button, useStyles2 } from '@grafana/ui';
import { applyFilters, hexCells, nearestIndex } from './analysis';
import { Court } from './Court';
import { FilterBar } from './FilterBar';
import { FLOORS } from './floors';
import { chooseLayout, COURT_LEFT, COURT_TOP, COURT_WIDTH, courtDepth, markRadius } from './layout';
import { HEX_RADIUS, HeatMarks, hexagon, ShotMarks } from './Marks';
import { Readout, type Selection } from './Readout';
import { readShots } from './readShots';
import { NO_FILTERS, type Filters, type ShotMapOptions } from './types';

const POINTER_REACH = 45;
const ARROW_STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export function ShotMapPanel({ data, width, height, options, onOptionsChange }: PanelProps<ShotMapOptions>) {
  const styles = useStyles2(getStyles);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [hovered, setHovered] = useState(-1);
  const [pinned, setPinned] = useState(-1);

  const { shots: allShots, missingColumns } = useMemo(() => readShots(data.series), [data.series]);
  const shots = useMemo(() => applyFilters(allShots, filters), [allShots, filters]);
  const cells = useMemo(() => hexCells(shots, HEX_RADIUS), [shots]);

  const depth = useMemo(() => courtDepth(allShots), [allShots]);
  const manyGames = useMemo(() => new Set(allShots.map(({ game }) => game)).size > 1, [allShots]);
  const filtersVisible = options.showFilters && allShots.length > 0;
  const { beside, scale, courtHeight } = chooseLayout(width, height, depth, filtersVisible);

  const { view } = options;
  const markerSize = markRadius(options.markerSize, scale);
  const colors = FLOORS[options.floor];
  const marks = view === 'shots' ? shots : cells;
  const activeIndex = marks[hovered] ? hovered : pinned;
  const active = marks[activeIndex];

  const clearSelection = () => {
    setHovered(-1);
    setPinned(-1);
  };
  const changeFilters = (next: Filters) => {
    setFilters(next);
    clearSelection();
  };
  const changeView = (next: ShotMapOptions['view']) => {
    clearSelection();
    onOptionsChange({ ...options, view: next });
  };

  const markAt = ({ clientX, clientY, currentTarget }: PointerEvent<SVGSVGElement>) => {
    const matrix = currentTarget.getScreenCTM();
    if (!matrix) {
      return -1;
    }
    const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    return nearestIndex(marks, x, y, POINTER_REACH);
  };

  const moveWithKeys = (event: KeyboardEvent) => {
    const step = ARROW_STEPS[event.key];
    if (step && marks.length > 0) {
      event.preventDefault();
      setHovered(-1);
      setPinned((current) =>
        current < 0 && step < 0 ? marks.length - 1 : (current + step + marks.length) % marks.length
      );
    } else if (event.key === 'Escape') {
      clearSelection();
    }
  };

  let selection: Selection | undefined;
  if (active) {
    selection =
      view === 'shots' ? { kind: 'shot', shot: shots[activeIndex] } : { kind: 'cell', cell: cells[activeIndex] };
  }

  const message = emptyMessage(allShots.length, shots.length, missingColumns);

  return (
    <div className={styles.panel} style={{ width, height }}>
      {filtersVisible && (
        <FilterBar shots={allShots} filters={filters} view={view} onFilter={changeFilters} onView={changeView} />
      )}
      <div className={beside ? styles.row : styles.column}>
        <div className={styles.court}>
          <svg
            className={styles.svg}
            width={COURT_WIDTH * scale}
            height={courtHeight}
            viewBox={`${COURT_LEFT} ${COURT_TOP} ${COURT_WIDTH} ${depth}`}
            role="application"
            aria-label={`Half court with ${shots.length} shots. Use the arrow keys to move between marks.`}
            tabIndex={0}
            onPointerMove={(event) => setHovered(markAt(event))}
            onPointerLeave={() => setHovered(-1)}
            onPointerDown={(event) => setPinned(markAt(event))}
            onKeyDown={moveWithKeys}
          >
            <Court colors={colors} />
            {view === 'shots' ? (
              <ShotMarks shots={shots} colors={colors} size={markerSize} />
            ) : (
              <HeatMarks cells={cells} colors={colors} />
            )}
            {active && (
              <path
                d={hexagon(active.x, active.y, view === 'shots' ? markerSize * 2.2 : HEX_RADIUS)}
                fill="none"
                stroke={colors.lines}
                strokeWidth={9}
              />
            )}
          </svg>
          {message && (
            <div className={styles.message}>
              <p>{message}</p>
              {allShots.length > 0 && (
                <Button size="sm" variant="secondary" onClick={() => changeFilters(NO_FILTERS)}>
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </div>
        {allShots.length > 0 && (
          <Readout
            manyGames={manyGames}
            shots={shots}
            selection={selection}
            view={view}
            colors={colors}
            beside={beside}
          />
        )}
      </div>
      <p className={styles.author}>Developed by Ali Ege Yözdemir</p>
    </div>
  );
}

function emptyMessage(total: number, visible: number, missingColumns: string[]): string {
  if (missingColumns.length > 0) {
    return `This panel needs the columns ${missingColumns.join(', ')}. With the EuroLeague data source, set Show to Shots.`;
  }
  if (total === 0) {
    return 'No shots yet. Edit the panel and pick a game.';
  }
  return visible === 0 ? 'No shots match these filters.' : '';
}

const getStyles = (theme: GrafanaTheme2) => ({
  panel: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(1), overflow: 'hidden' }),
  row: css({ display: 'flex', justifyContent: 'center', gap: theme.spacing(2), flex: 1, minHeight: 0 }),
  column: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(1), flex: 1, minHeight: 0 }),
  court: css({ position: 'relative', flex: '0 1 auto', minWidth: 0, minHeight: 0 }),
  svg: css({
    display: 'block',
    margin: '0 auto',
    maxWidth: '100%',
    maxHeight: '100%',
    cursor: 'crosshair',
    '&:focus-visible': { outline: `2px solid ${theme.colors.primary.main}` },
  }),
  message: css({
    position: 'absolute',
    inset: 0,
    margin: 'auto',
    width: 'fit-content',
    height: 'fit-content',
    maxWidth: '80%',
    padding: theme.spacing(1.5, 2),
    textAlign: 'center',
    background: theme.colors.background.primary,
    borderRadius: theme.shape.radius.default,
  }),
  author: css({
    margin: 0,
    color: theme.colors.text.secondary,
    fontSize: theme.typography.bodySmall.fontSize,
  }),
});
