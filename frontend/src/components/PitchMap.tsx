import React from 'react';

interface PitchMapProps {
  positions: Record<string, number>;
}

export const PitchMap: React.FC<PitchMapProps> = ({ positions = {} }) => {
  // Symmetrical 2D tactical pitch coordinates (x: 18% left, 50% center, 82% right)
  const posConfig: Record<string, { label: string; x: number; y: number }> = {
    stc: { label: 'ST',  x: 50, y: 11 },
    aml: { label: 'AML', x: 19, y: 25 },
    amc: { label: 'AMC', x: 50, y: 25 },
    amr: { label: 'AMR', x: 81, y: 25 },
    ml:  { label: 'ML',  x: 19, y: 41 },
    mc:  { label: 'MC',  x: 50, y: 41 },
    mr:  { label: 'MR',  x: 81, y: 41 },
    wbl: { label: 'WBL', x: 19, y: 57 },
    dm:  { label: 'DM',  x: 50, y: 57 },
    wbr: { label: 'WBR', x: 81, y: 57 },
    dl:  { label: 'DL',  x: 19, y: 73 },
    dc:  { label: 'DC',  x: 50, y: 73 },
    dr:  { label: 'DR',  x: 81, y: 73 },
    gk:  { label: 'GK',  x: 50, y: 89 },
  };

  const getBadgeStyle = (score: number) => {
    if (score >= 20) {
      return 'bg-emerald-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(16,185,129,0.75)] border-emerald-300 ring-1 ring-emerald-400/50';
    } else if (score >= 15) {
      return 'bg-lime-500 text-slate-950 font-bold border-lime-300 shadow-sm';
    } else if (score >= 10) {
      return 'bg-amber-500 text-slate-950 font-bold border-amber-300';
    } else {
      return 'bg-slate-900/85 text-slate-500 border-slate-700/60 font-medium';
    }
  };

  const getPositionLevelText = (score: number) => {
    if (score >= 20) return 'Doğal (20/20)';
    if (score >= 15) return `Yetkin (${score}/20)`;
    if (score >= 10) return `Kullanışlı (${score}/20)`;
    return `Zayıf (${score}/20)`;
  };

  return (
    <div className="relative w-full max-w-[270px] h-[330px] bg-gradient-to-b from-emerald-950/50 via-emerald-950/35 to-emerald-950/50 rounded-xl border border-emerald-800/40 overflow-hidden shadow-inner select-none">
      {/* Pitch Markings using fixed numeric viewBox (100% WebKit/WKWebView compatible) */}
      <svg
        viewBox="0 0 270 330"
        className="absolute inset-0 w-full h-full pointer-events-none stroke-emerald-500/25 fill-none"
        strokeWidth="1.5"
      >
        {/* Outer pitch boundary */}
        <rect x="14" y="14" width="242" height="302" rx="6" />
        {/* Halfway line */}
        <line x1="14" y1="165" x2="256" y2="165" />
        {/* Center circle & spot */}
        <circle cx="135" cy="165" r="34" />
        <circle cx="135" cy="165" r="2.5" className="fill-emerald-500/30" />
        {/* Top penalty area & 6-yard box */}
        <rect x="68" y="14" width="134" height="46" />
        <rect x="98" y="14" width="74" height="18" />
        {/* Bottom penalty area & 6-yard box */}
        <rect x="68" y="270" width="134" height="46" />
        <rect x="98" y="298" width="74" height="18" />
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
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-11 h-6 flex items-center justify-center rounded-md text-[10px] border transition-all cursor-default ${style}`}
          >
            {cfg.label}
          </div>
        );
      })}
    </div>
  );
};
