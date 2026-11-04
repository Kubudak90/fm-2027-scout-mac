import React from 'react';

interface PitchMapProps {
  positions: Record<string, number>;
}

export const PitchMap: React.FC<PitchMapProps> = ({ positions = {} }) => {
  // Positions layout on a 2D football pitch (top=Opponent Goal, bottom=Own Goal)
  const posConfig: Record<string, { label: string; x: number; y: number }> = {
    gk:  { label: 'GK',  x: 50, y: 88 },
    dl:  { label: 'DL',  x: 18, y: 72 },
    dc:  { label: 'DC',  x: 50, y: 72 },
    dr:  { label: 'DR',  x: 82, y: 72 },
    wbl: { label: 'WBL', x: 15, y: 56 },
    wbr: { label: 'WBR', x: 85, y: 56 },
    dm:  { label: 'DM',  x: 50, y: 56 },
    ml:  { label: 'ML',  x: 18, y: 40 },
    mc:  { label: 'MC',  x: 50, y: 40 },
    mr:  { label: 'MR',  x: 82, y: 40 },
    aml: { label: 'AML', x: 20, y: 24 },
    amc: { label: 'AMC', x: 50, y: 24 },
    amr: { label: 'AMR', x: 80, y: 24 },
    stc: { label: 'ST',  x: 50, y: 10 },
  };

  const getBadgeStyle = (score: number) => {
    if (score >= 20) {
      return 'bg-emerald-500 text-black font-bold shadow-[0_0_8px_rgba(16,185,129,0.8)] border-emerald-300';
    } else if (score >= 15) {
      return 'bg-lime-500 text-black font-semibold border-lime-300';
    } else if (score >= 10) {
      return 'bg-amber-500 text-black font-medium border-amber-300';
    } else {
      return 'bg-slate-800/80 text-slate-500 border-slate-700/50';
    }
  };

  const getPositionLevelText = (score: number) => {
    if (score >= 20) return 'Doğal (20)';
    if (score >= 15) return `Yetkin (${score})`;
    if (score >= 10) return `Kullanışlı (${score})`;
    return `Zayıf (${score})`;
  };

  return (
    <div className="relative w-full max-w-[280px] h-[340px] bg-emerald-950/40 rounded-xl border border-emerald-800/30 overflow-hidden shadow-inner p-2 select-none">
      {/* Pitch Lines */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none stroke-emerald-600/30 fill-none" strokeWidth="1.5">
        {/* Outer border */}
        <rect x="12" y="12" width="calc(100% - 24px)" height="calc(100% - 24px)" rx="4" />
        {/* Halfway line */}
        <line x1="12" y1="50%" x2="calc(100% - 12px)" y2="50%" />
        {/* Center circle */}
        <circle cx="50%" cy="50%" r="36" />
        <circle cx="50%" cy="50%" r="2" fill="currentColor" />
        {/* Top penalty box */}
        <rect x="25%" y="12" width="50%" height="48" />
        <rect x="38%" y="12" width="24%" height="18" />
        {/* Bottom penalty box */}
        <rect x="25%" y="calc(100% - 60px)" width="50%" height="48" />
        <rect x="38%" y="calc(100% - 30px)" width="24%" height="18" />
      </svg>

      {/* Position Nodes */}
      {Object.entries(posConfig).map(([key, cfg]) => {
        const val = positions[key] || 0;
        const style = getBadgeStyle(val);
        const title = `${cfg.label}: ${getPositionLevelText(val)}`;

        return (
          <div
            key={key}
            title={title}
            style={{ left: `${cfg.x}%`, top: `${cfg.y}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded text-[10px] border transition-all cursor-default ${style}`}
          >
            {cfg.label}
          </div>
        );
      })}
    </div>
  );
};
