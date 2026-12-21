import React, { memo, useId } from 'react';
import { type FloorColors } from './floors';
import { COURT_LEFT, COURT_TOP, COURT_WIDTH, DEEPEST_VISIBLE } from './layout';

const BASELINE = -157.5;
const HALF_COURT = 1242.5;
const PLANK = { width: 36, length: 420 };

export const Court = memo(function Court({ colors }: { colors: FloorColors }) {
  const pattern = useId();

  return (
    <g>
      <defs>
        <pattern id={pattern} width={PLANK.width * 3} height={PLANK.length} patternUnits="userSpaceOnUse">
          {colors.planks.map((color, index) => {
            const x = index * PLANK.width;
            const joint = (index * PLANK.length) / 3 + 40;
            return (
              <g key={color}>
                <rect x={x} width={PLANK.width} height={PLANK.length} fill={color} />
                <path
                  d={`M${x} 0V${PLANK.length}M${x} ${joint}h${PLANK.width}`}
                  stroke={colors.seam}
                  strokeWidth={1.5}
                  opacity={0.55}
                />
              </g>
            );
          })}
        </pattern>
      </defs>
      <rect
        x={COURT_LEFT}
        y={COURT_TOP}
        width={COURT_WIDTH}
        height={DEEPEST_VISIBLE - COURT_TOP}
        fill={`url(#${pattern})`}
      />
      <rect x={-245} y={BASELINE} width={490} height={580} fill={colors.key} />
      <g fill="none" stroke={colors.lines} strokeWidth={6}>
        <path d={`M-750 ${HALF_COURT}V${BASELINE}H750V${HALF_COURT}Z`} />
        <rect x={-245} y={BASELINE} width={490} height={580} />
        <path d="M-180 422.5A180 180 0 0 0 180 422.5" />
        <path d={`M-660 ${BASELINE}V141.5A675 675 0 0 0 660 141.5V${BASELINE}`} />
        <path d="M-125 -37.5V0A125 125 0 0 0 125 0V-37.5" />
        <path d={`M-180 ${HALF_COURT}A180 180 0 0 1 180 ${HALF_COURT}`} />
        <path d="M-90 -37.5H90" strokeWidth={9} />
      </g>
      <circle r={22.5} fill="none" stroke={colors.rim} strokeWidth={7} />
    </g>
  );
});
