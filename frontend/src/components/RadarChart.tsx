import React from 'react';
import { RadarScores, ProjectionViewMode } from '../types/scout';

interface RadarChartProps {
  scores: RadarScores;
  baseScores?: RadarScores;
  mode?: ProjectionViewMode;
  size?: number;
}

export const RadarChart: React.FC<RadarChartProps> = ({
  scores,
  baseScores,
  mode = 'current',
  size = 210
}) => {
  const categories = [
    { key: 'pace' as const, label: 'Hız', val: scores.pace, baseVal: baseScores?.pace ?? scores.pace },
    { key: 'technical' as const, label: 'Teknik', val: scores.technical, baseVal: baseScores?.technical ?? scores.technical },
    { key: 'attacking' as const, label: 'Hücum', val: scores.attacking, baseVal: baseScores?.attacking ?? scores.attacking },
    { key: 'mental' as const, label: 'Zihinsel', val: scores.mental, baseVal: baseScores?.mental ?? scores.mental },
    { key: 'defending' as const, label: 'Savunma', val: scores.defending, baseVal: baseScores?.defending ?? scores.defending },
    { key: 'physical' as const, label: 'Fiziksel', val: scores.physical, baseVal: baseScores?.physical ?? scores.physical },
  ];

  // Wider SVG canvas so side labels never overlap the hexagon or clip at edges
  const svgWidth = 340;
  const svgHeight = 240;
  const centerX = svgWidth / 2;
  const centerY = svgHeight / 2;
  const radius = (size / 2) - 24;
  const totalAxes = categories.length;
  const angleStep = (Math.PI * 2) / totalAxes;

  const levels = [5, 10, 15, 20];

  const getCoordinates = (value: number, index: number) => {
    const angle = (index * angleStep) - (Math.PI / 2);
    const r = (Math.min(20, Math.max(0, value)) / 20) * radius;
    return {
      x: centerX + r * Math.cos(angle),
      y: centerY + r * Math.sin(angle)
    };
  };

  const points = categories.map((cat, i) => {
    const { x, y } = getCoordinates(cat.val, i);
    return `${x},${y}`;
  }).join(' ');

  const basePoints = categories.map((cat, i) => {
    const { x, y } = getCoordinates(cat.baseVal, i);
    return `${x},${y}`;
  }).join(' ');

  const isProjection = mode !== 'current';
  const fillColor =
    mode === 'full_pa'
      ? 'rgba(245, 158, 11, 0.28)'
      : mode === 'projected_peak'
      ? 'rgba(16, 185, 129, 0.28)'
      : 'rgba(232, 237, 223, 0.25)';

  const strokeColor =
    mode === 'full_pa'
      ? '#f59e0b'
      : mode === 'projected_peak'
      ? '#10b981'
      : '#E8EDDF';

  const dotClass =
    mode === 'full_pa'
      ? 'fill-amber-400 stroke-slate-900 stroke-2'
      : mode === 'projected_peak'
      ? 'fill-emerald-400 stroke-slate-900 stroke-2'
      : 'fill-cyan-400 stroke-slate-900 stroke-2';

  return (
    <div className="flex flex-col items-center w-full">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full max-w-[340px] h-auto overflow-visible"
      >
        {/* Background Grids */}
        {levels.map((lvl) => {
          const gridPoints = categories.map((_, i) => {
            const { x, y } = getCoordinates(lvl, i);
            return `${x},${y}`;
          }).join(' ');
          return (
            <polygon
              key={lvl}
              points={gridPoints}
              fill={lvl === 20 ? 'rgba(13, 21, 18, 0.55)' : 'none'}
              stroke="#33433B"
              strokeWidth={lvl === 20 ? '1.5' : '1'}
              strokeDasharray={lvl === 20 ? 'none' : '3,3'}
            />
          );
        })}

        {/* Axis lines */}
        {categories.map((_, i) => {
          const { x, y } = getCoordinates(20, i);
          return (
            <line
              key={i}
              x1={centerX}
              y1={centerY}
              x2={x}
              y2={y}
              stroke="#33433B"
              strokeWidth="1"
            />
          );
        })}

        {/* Base Current CA polygon overlay when in projection mode */}
        {isProjection && baseScores && (
          <polygon
            points={basePoints}
            fill="rgba(232, 237, 223, 0.10)"
            stroke="#E8EDDF"
            strokeWidth="1.5"
            strokeDasharray="3,3"
          />
        )}

        {/* Active Data polygon */}
        <polygon
          points={points}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth="2.5"
        />

        {/* Vertex dots */}
        {categories.map((cat, i) => {
          const { x, y } = getCoordinates(cat.val, i);
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="3.8"
              className={dotClass}
            />
          );
        })}

        {/* Smartly anchored labels outside each vertex */}
        {categories.map((cat, i) => {
          const angle = (i * angleStep) - (Math.PI / 2);
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const labelDist = radius + 14;
          let lx = centerX + labelDist * cosA;
          let ly = centerY + labelDist * sinA;

          let anchor: 'start' | 'middle' | 'end' = 'middle';
          if (cosA > 0.25) {
            anchor = 'start';
            lx += 4;
          } else if (cosA < -0.25) {
            anchor = 'end';
            lx -= 4;
          } else if (sinA < -0.5) {
            ly -= 4;
          } else if (sinA > 0.5) {
            ly += 6;
          }

          const gained = isProjection && cat.val > cat.baseVal;
          const valText = gained ? `${cat.baseVal}→${cat.val}` : `${cat.val}`;

          return (
            <text
              key={i}
              x={lx}
              y={ly}
              textAnchor={anchor}
              dominantBaseline="middle"
              className="text-[11px] font-semibold select-none tabular-nums"
            >
              <tspan className="fill-slate-300">{cat.label} </tspan>
              <tspan
                className={
                  gained
                    ? mode === 'full_pa'
                      ? 'fill-amber-300 font-bold'
                      : 'fill-emerald-300 font-bold'
                    : 'fill-cyan-300 font-bold'
                }
              >
                ({valText})
              </tspan>
            </text>
          );
        })}
      </svg>
    </div>
  );
};
