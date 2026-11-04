import React from 'react';
import { SearchFilters } from '../types/scout';
import { Filter, RotateCcw, Search, Sliders, ChevronDown } from 'lucide-react';

interface FilterSidebarProps {
  filters: SearchFilters;
  onChange: (updated: Partial<SearchFilters>) => void;
  onReset: () => void;
}

export const FilterSidebar: React.FC<FilterSidebarProps> = ({ filters, onChange, onReset }) => {
  const positions = [
    { key: '', label: 'Tümü' },
    { key: 'ST', label: 'ST (Forvet)' },
    { key: 'LW', label: 'LW (Sol K.)' },
    { key: 'RW', label: 'RW (Sağ K.)' },
    { key: 'CAM', label: 'CAM (10 No)' },
    { key: 'CM', label: 'CM (Orta S.)' },
    { key: 'DM', label: 'DM (Ön Lib.)' },
    { key: 'LB', label: 'LB (Sol Bek)' },
    { key: 'RB', label: 'RB (Sağ Bek)' },
    { key: 'CB', label: 'CB (Stoper)' },
    { key: 'GK', label: 'GK (Kaleci)' },
  ];

  const roles = [
    { key: '', label: 'Tüm Roller' },
    { key: 'Inside Forward', label: 'Inside Forward (Ters Kanat)' },
    { key: 'Advanced Forward', label: 'Advanced Forward (Fırsatçı Golcü)' },
    { key: 'Complete Forward', label: 'Complete Forward (Komple Forvet)' },
    { key: 'Poacher', label: 'Poacher (Yaratıcı Forvet)' },
    { key: 'Inverted Winger', label: 'Inverted Winger (İçe Kat Eden)' },
    { key: 'Advanced Playmaker', label: 'Advanced Playmaker (Ofansif OK)' },
    { key: 'Deep Lying Playmaker', label: 'Deep Lying Playmaker (Geriden OK)' },
    { key: 'Box-to-Box Midfielder', label: 'Box-to-Box (İki Yönlü)' },
    { key: 'Ball Winning Midfielder', label: 'Ball Winning (Savaşçı OS)' },
    { key: 'Mezzala', label: 'Mezzala' },
    { key: 'Regista', label: 'Regista' },
    { key: 'Ball Playing Defender', label: 'Ball Playing Defender (Pasör Stoper)' },
    { key: 'Wing Back', label: 'Wing Back (Kanat Bek)' },
    { key: 'Inverted Wing Back', label: 'Inverted Wing Back (Ters Kanat Bek)' },
    { key: 'Sweeper Keeper', label: 'Sweeper Keeper (Libero Kaleci)' },
  ];

  return (
    <aside className="w-80 bg-[#0e131d] border-r border-slate-800/80 flex flex-col h-full shrink-0 select-none overflow-y-auto">
      {/* Sidebar Header */}
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-200 font-bold text-xs uppercase tracking-wider">
          <Filter className="w-4 h-4 text-cyan-400" />
          <span>Filtreleme & Arama</span>
        </div>
        <button
          onClick={onReset}
          className="text-slate-400 hover:text-white flex items-center gap-1 text-[11px] font-medium transition"
          title="Filtreleri sıfırla"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Sıfırla</span>
        </button>
      </div>

      <div className="p-4 space-y-5 text-xs text-slate-300">
        {/* Search Name Input */}
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">Oyuncu İsmi</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="İsim veya soyisim..."
              value={filters.query}
              onChange={(e) => onChange({ query: e.target.value, page: 1 })}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* Club Search */}
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">Kulüp</label>
          <input
            type="text"
            placeholder="Örn: Galatasaray, Real Madrid..."
            value={filters.club}
            onChange={(e) => onChange({ club: e.target.value, page: 1 })}
            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        {/* Position Pills */}
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">Pozisyon</label>
          <div className="grid grid-cols-3 gap-1.5">
            {positions.map((p) => (
              <button
                key={p.key}
                onClick={() => onChange({ position: p.key, page: 1 })}
                className={`py-1 px-1.5 rounded-md text-[10px] font-semibold text-center border transition ${
                  filters.position === p.key
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold shadow-sm'
                    : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Age Range */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">Yaş Aralığı</span>
            <span className="text-cyan-400 font-semibold">{filters.min_age} - {filters.max_age}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={14}
              max={45}
              value={filters.min_age}
              onChange={(e) => onChange({ min_age: Number(e.target.value), page: 1 })}
              className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-center"
            />
            <input
              type="number"
              min={14}
              max={45}
              value={filters.max_age}
              onChange={(e) => onChange({ max_age: Number(e.target.value), page: 1 })}
              className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-center"
            />
          </div>
        </div>

        {/* CA & PA Sliders */}
        <div className="space-y-3 pt-2 border-t border-slate-800/60">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Asgari CA (Mevcut Yetenek)</span>
              <span className="text-indigo-400 font-bold">{filters.min_ca} / 200</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={filters.min_ca}
              onChange={(e) => onChange({ min_ca: Number(e.target.value), page: 1 })}
              className="w-full accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Asgari PA (Potansiyel Yetenek)</span>
              <span className="text-amber-400 font-bold">{filters.min_pa} / 200</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={filters.min_pa}
              onChange={(e) => onChange({ min_pa: Number(e.target.value), page: 1 })}
              className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Asgari Projeksiyon (Tahmini Peak CA)</span>
              <span className="text-emerald-400 font-bold">{filters.min_projected_ca} / 200</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={filters.min_projected_ca}
              onChange={(e) => onChange({ min_projected_ca: Number(e.target.value), page: 1 })}
              className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        {/* Tactical Role & Rating */}
        <div className="space-y-2 pt-2 border-t border-slate-800/60">
          <label className="block text-[11px] font-medium text-slate-400">Taktiksel Rol</label>
          <div className="relative">
            <select
              value={filters.role}
              onChange={(e) => {
                const newRole = e.target.value;
                onChange({
                  role: newRole,
                  min_role_rating: newRole ? (filters.min_role_rating ?? 70) : undefined,
                  page: 1,
                });
              }}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 appearance-none focus:outline-none focus:border-cyan-500 cursor-pointer"
            >
              {roles.map((r) => (
                <option key={r.key} value={r.key} className="bg-slate-900 text-slate-100">
                  {r.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-500 pointer-events-none" />
          </div>

          {filters.role && (
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Asgari Rol Puanı (%)</span>
                <span className="text-cyan-400 font-bold">{filters.min_role_rating || 70}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                step={2}
                value={filters.min_role_rating || 70}
                onChange={(e) => onChange({ min_role_rating: Number(e.target.value), page: 1 })}
                className="w-full accent-cyan-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
            </div>
          )}
        </div>

        {/* Hidden Attributes */}
        <div className="space-y-3 pt-2 border-t border-slate-800/60">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
            <Sliders className="w-3.5 h-3.5 text-purple-400" />
            <span>Gizli Özellikler</span>
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Asgari Tutarlılık (Consistency)</span>
              <span className="text-purple-400 font-bold">{filters.min_consistency || 0}+</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={filters.min_consistency || 0}
              onChange={(e) => onChange({ min_consistency: Number(e.target.value) || undefined, page: 1 })}
              className="w-full accent-purple-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Asgari Önemli Maçlar (Big Matches)</span>
              <span className="text-amber-400 font-bold">{filters.min_important_matches || 0}+</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={filters.min_important_matches || 0}
              onChange={(e) => onChange({ min_important_matches: Number(e.target.value) || undefined, page: 1 })}
              className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Azami Sakatlık Riski (Max Injury)</span>
              <span className="text-rose-400 font-bold">{filters.max_injury_proneness || 20}</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={filters.max_injury_proneness || 20}
              onChange={(e) => onChange({ max_injury_proneness: Number(e.target.value) === 20 ? undefined : Number(e.target.value), page: 1 })}
              className="w-full accent-rose-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Asgari Profesyonellik</span>
              <span className="text-blue-400 font-bold">{filters.min_professionalism || 0}+</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={filters.min_professionalism || 0}
              onChange={(e) => onChange({ min_professionalism: Number(e.target.value) || undefined, page: 1 })}
              className="w-full accent-blue-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        {/* Sorting options */}
        <div className="pt-2 border-t border-slate-800/60">
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">Sıralama Ölçütü</label>
          <div className="flex gap-2">
            <select
              value={filters.sort_by}
              onChange={(e) => onChange({ sort_by: e.target.value, page: 1 })}
              className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
            >
              <option value="pa">Potansiyel (PA)</option>
              <option value="ca">Mevcut Yetenek (CA)</option>
              <option value="projected_ca">Projeksiyon (Peak CA)</option>
              <option value="role_rating">En İyi Rol Puanı</option>
              <option value="age">Yaş</option>
              <option value="value">Piyasa Değeri</option>
              <option value="consistency">Tutarlılık</option>
            </select>
            <button
              onClick={() => onChange({ sort_desc: !filters.sort_desc, page: 1 })}
              className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs font-semibold text-slate-300 hover:text-white"
            >
              {filters.sort_desc ? '↓ Azalan' : '↑ Artan'}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
