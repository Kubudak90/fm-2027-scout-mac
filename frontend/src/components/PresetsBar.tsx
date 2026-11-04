import React from 'react';
import { Sparkles, Flame, DollarSign, Shield, Target, UserX } from 'lucide-react';

interface PresetsBarProps {
  activePreset: string | undefined;
  onSelectPreset: (preset: string | undefined) => void;
}

export const PresetsBar: React.FC<PresetsBarProps> = ({ activePreset, onSelectPreset }) => {
  const presets = [
    { id: undefined, label: 'Tüm Oyuncular', icon: Sparkles, color: 'text-slate-300' },
    { id: 'wonderkids', label: 'Harika Çocuklar (Wonderkids)', icon: Flame, color: 'text-amber-400' },
    { id: 'bargains', label: 'Kelepir Yetenekler', icon: DollarSign, color: 'text-emerald-400' },
    { id: 'iron_men', label: 'Demir Adamlar (Sakatlanmaz)', icon: Shield, color: 'text-cyan-400' },
    { id: 'big_match', label: 'Büyük Maç Kazananları', icon: Target, color: 'text-purple-400' },
    { id: 'free_agents', label: 'Boşta / Kulüpsüzler', icon: UserX, color: 'text-rose-400' },
  ];

  return (
    <div className="h-12 bg-[#0f141f] border-b border-slate-800/80 px-6 flex items-center gap-2 overflow-x-auto select-none shrink-0">
      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mr-2 shrink-0">
        Hızlı Keşif:
      </span>
      {presets.map((p) => {
        const Icon = p.icon;
        const isActive = activePreset === p.id;
        return (
          <button
            key={p.id || 'all'}
            onClick={() => onSelectPreset(p.id)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 ${
              isActive
                ? 'bg-slate-200 text-slate-900 border-white shadow-sm font-semibold'
                : 'bg-slate-900/60 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-slate-900' : p.color}`} />
            <span>{p.label}</span>
          </button>
        );
      })}
    </div>
  );
};
