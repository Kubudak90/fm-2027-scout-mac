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
  size = 220
}) => {
  const categories = [
    { key: 'pace' as const, label: 'Hız', val: scores.pace, baseVal: baseScores?.pace ?? scores.pace },
    { key: 'technical' as const, label: 'Teknik', val: scores.technical, baseVal: baseScores?.technical ?? scores.technical },
    { key: 'attacking' as const, label: 'Hücum', val: scores.attacking, baseVal: baseScores?.attacking ?? scores.attacking },
    { key: 'mental' as const, label: 'Zihinsel', val: scores.mental, baseVal: baseScores?.mental ?? scores.mental },
    { key: 'defending' as const, label: 'Savunma', val: scores.defending, baseVal: baseScores?.defending ?? scores.defending },
    { key: 'physical' as const, label: 'Fiziksel', val: scores.physical, baseVal: baseScores?.physical ?? scores.physical },
  ];

  const center = size / 2;
  const radius = (size / 2) - 34;
  const totalAxes = categories.length;
  const angleStep = (Math.PI * 2) / totalAxes;

  // Grid levels (5, 10, 15, 20)
  const levels = [5, 10, 15, 20];

  const getCoordinates = (value: number, index: number) => {
    const angle = (index * angleStep) - (Math.PI / 2);
    const r = (Math.min(20, Math.max(0, value)) / 20) * radius;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle)
    };
  };

  // Active polygon points
  const points = categories.map((cat, i) => {
    const { x, y } = getCoordinates(cat.val, i);
    return `${x},${y}`;
  }).join(' ');

  // Base (current CA) polygon points for comparison overlay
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
      : 'rgba(6, 182, 212, 0.25)';

  const strokeColor =
    mode === 'full_pa'
      ? '#f59e0b'
      : mode === 'projected_peak'
      ? '#10b981'
      : '#06b6d4';

  const dotClass =
    mode === 'full_pa'
      ? 'fill-amber-400 stroke-slate-900 stroke-2'
      : mode === 'projected_peak'
      ? 'fill-emerald-400 stroke-slate-900 stroke-2'
      : 'fill-cyan-400 stroke-slate-900 stroke-2';

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} className="overflow-visible">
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
              fill={lvl === 20 ? 'rgba(30, 41, 59, 0.4)' : 'none'}
              stroke="#273248"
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
              x1={center}
              y1={center}
              x2={x}
              y2={y}
              stroke="#273248"
              strokeWidth="1"
            />
          );
        })}

        {/* Base Current CA polygon overlay when in projection mode */}
        {isProjection && baseScores && (
          <polygon
            points={basePoints}
            fill="rgba(6, 182, 212, 0.10)"
            stroke="#06b6d4"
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
              r="4"
              className={dotClass}
            />
          );
        })}

        {/* Labels */}
        {categories.map((cat, i) => {
          const angle = (i * angleStep) - (Math.PI / 2);
          const labelDist = radius + 22;
          const lx = center + labelDist * Math.cos(angle);
          const ly = center + labelDist * Math.sin(angle);
          const gained = isProjection && cat.val > cat.baseVal;

          return (
            <text
              key={i}
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className={`text-[10.5px] font-semibold select-none ${
                gained
                  ? mode === 'full_pa'
                    ? 'fill-amber-300'
                    : 'fill-emerald-300'
                  : 'fill-slate-300'
              }`}
            >
              {cat.label} ({gained ? `${cat.baseVal}→${cat.val}` : cat.val})
            </text>
          );
        })}
      </svg>
    </div>
  );
};
