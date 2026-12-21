import React, { memo } from 'react';
import { type HexCell } from './analysis';
import { type FloorColors } from './floors';
import { type MapShot } from './types';

export const HEX_RADIUS = 48;

interface ShotMarksProps {
  shots: MapShot[];
  colors: FloorColors;
  size: number;
}

interface ShotMarkProps {
  shot: Pick<MapShot, 'x' | 'y' | 'made'>;
  colors: FloorColors;
  size: number;
}

export const ShotMarks = memo(function ShotMarks({ shots, colors, size }: ShotMarksProps) {
  return (
    <g>
      {shots.map((shot, index) => (
        <ShotMark key={index} shot={shot} colors={colors} size={size} />
      ))}
    </g>
  );
});

export function ShotMark({ shot, colors, size }: ShotMarkProps) {
  if (shot.made) {
    return <circle cx={shot.x} cy={shot.y} r={size} fill={colors.made} stroke={colors.halo} strokeWidth={size / 4} />;
  }
  const arm = size * 0.8;
  const cross = `M${shot.x - arm} ${shot.y - arm}l${2 * arm} ${2 * arm}m0 ${-2 * arm}l${-2 * arm} ${2 * arm}`;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={cross} stroke={colors.halo} strokeWidth={size * 0.85} opacity={0.7} />
      <path d={cross} stroke={colors.missed} strokeWidth={size * 0.45} />
    </g>
  );
}

export const HeatMarks = memo(function HeatMarks({ cells, colors }: { cells: HexCell[]; colors: FloorColors }) {
  const busiest = Math.max(1, ...cells.map((cell) => cell.attempts));
  return (
    <g stroke={colors.halo} strokeWidth={3}>
      {cells.map((cell) => (
        <path
          key={`${cell.x}|${cell.y}`}
          d={hexagon(cell.x, cell.y, HEX_RADIUS * (0.35 + 0.6 * Math.sqrt(cell.attempts / busiest)))}
          fill={colors.heat[heatStep(cell)]}
        />
      ))}
    </g>
  );
});

export const HEAT_LABELS = ['Under 30%', '30–44%', '45–59%', '60% or more'];

function heatStep({ made, attempts }: HexCell): number {
  return [0.3, 0.45, 0.6].filter((limit) => made / attempts >= limit).length;
}

export function hexagon(x: number, y: number, radius: number): string {
  const corners = Array.from({ length: 6 }, (_, index) => {
    const angle = (Math.PI / 3) * index + Math.PI / 6;
    return `${(x + radius * Math.cos(angle)).toFixed(1)} ${(y + radius * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${corners.join('L')}Z`;
}
