import React from 'react';
import { SearchFilters } from '../types/scout';
import { Filter, RotateCcw, Search, Sliders, ChevronDown, HeartPulse } from 'lucide-react';

interface FilterSidebarProps {
  filters: SearchFilters;
  onChange: (updated: Partial<SearchFilters>) => void;
  onReset: () => void;
}

export const FilterSidebar: React.FC<FilterSidebarProps> = ({ filters, onChange, onReset }) => {
  const positions = [
    { key: 'ST', code: 'ST', label: 'Santrfor' },
    { key: 'LW', code: 'LW', label: 'Sol Kanat' },
    { key: 'RW', code: 'RW', label: 'Sağ Kanat' },
    { key: 'CAM', code: 'CAM', label: '10 Numara' },
    { key: 'CM', code: 'CM', label: 'Merkez OS' },
    { key: 'DM', code: 'DM', label: 'Ön Libero' },
    { key: 'LB', code: 'LB', label: 'Sol Bek' },
    { key: 'RB', code: 'RB', label: 'Sağ Bek' },
    { key: 'CB', code: 'CB', label: 'Stoper' },
    { key: 'GK', code: 'GK', label: 'Kaleci' },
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
    <aside className="w-64 xl:w-72 bg-slate-900 border-r border-slate-800/80 flex flex-col h-full shrink-0 select-none overflow-y-auto">
      {/* Sidebar Header */}
      <div className="h-11 px-4 border-b border-slate-800/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-slate-200 font-bold text-xs">
          <Filter className="w-3.5 h-3.5 text-cyan-400" />
          <span>Filtreler</span>
        </div>
        <button
          onClick={onReset}
          className="text-slate-400 hover:text-white flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded hover:bg-slate-800/70 transition"
          title="Filtreleri sıfırla"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Sıfırla</span>
        </button>
      </div>

      <div className="p-4 space-y-4 text-xs text-slate-300">
        {/* Search Name Input */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Oyuncu İsmi</label>
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 absolute left-2.5 text-slate-500 pointer-events-none" />
            <input
              type="text"
              placeholder="İsim veya soyisim..."
              value={filters.query}
              onChange={(e) => onChange({ query: e.target.value, page: 1 })}
              className="w-full h-8 bg-slate-900/90 border border-slate-800 rounded-lg pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
            />
          </div>
        </div>

        {/* Club Search */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Kulüp</label>
          <input
            type="text"
            placeholder="Örn: Galatasaray, Real Madrid..."
            value={filters.club}
            onChange={(e) => onChange({ club: e.target.value, page: 1 })}
            className="w-full h-8 bg-slate-900/90 border border-slate-800 rounded-lg px-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
          />
          <button
            type="button"
            onClick={() => onChange({ injured_only: !filters.injured_only, page: 1 })}
            className={`mt-2 w-full h-7 rounded-lg text-[11px] font-semibold border transition flex items-center justify-center gap-1.5 ${
              filters.injured_only
                ? 'bg-rose-600 text-white border-rose-400 shadow-sm'
                : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-rose-300 hover:border-rose-800/60'
            }`}
          >
            <HeartPulse className="w-3.5 h-3.5 shrink-0" />
            <span>Sadece Aktif Sakatlar</span>
          </button>
        </div>

        {/* Symmetrical Position Grid */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Mevki</label>
          <button
            onClick={() => onChange({ position: '', page: 1 })}
            className={`w-full h-7 mb-1.5 rounded-lg text-[11px] font-semibold border transition flex items-center justify-center ${
              filters.position === ''
                ? 'bg-cyan-400 text-slate-950 border-cyan-400 font-bold shadow-sm'
                : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            Tüm Mevkiler
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            {positions.map((p) => {
              const active = filters.position === p.key;
              return (
                <button
                  key={p.key}
                  onClick={() => onChange({ position: active ? '' : p.key, page: 1 })}
                  className={`h-7 px-2 rounded-lg text-[11px] border transition flex items-center justify-between ${
                    active
                      ? 'bg-cyan-400 text-slate-950 border-cyan-400 font-bold shadow-sm'
                      : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <span className={`font-mono text-[10px] font-bold ${active ? 'text-slate-950' : 'text-cyan-400'}`}>
                    {p.code}
                  </span>
                  <span className="truncate ml-1.5">{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Age Range */}
        <div className="space-y-1.5 pt-2 border-t border-slate-800/60">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400 font-semibold">Yaş Aralığı</span>
            <span className="text-cyan-400 font-bold font-mono tabular-nums">
              {filters.min_age} – {filters.max_age}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="relative flex items-center">
              <span className="absolute left-2.5 text-[10px] text-slate-500 pointer-events-none">Min</span>
              <input
                type="number"
                min={14}
                max={45}
                value={filters.min_age}
                onChange={(e) => onChange({ min_age: Number(e.target.value), page: 1 })}
                className="w-full h-7 bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-2 text-xs text-right font-mono tabular-nums focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="relative flex items-center">
              <span className="absolute left-2.5 text-[10px] text-slate-500 pointer-events-none">Max</span>
              <input
                type="number"
                min={14}
                max={45}
                value={filters.max_age}
                onChange={(e) => onChange({ max_age: Number(e.target.value), page: 1 })}
                className="w-full h-7 bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-2 text-xs text-right font-mono tabular-nums focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </div>

        {/* CA & PA Sliders */}
        <div className="space-y-3 pt-2 border-t border-slate-800/60">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-slate-400">Asgari CA (Mevcut)</span>
              <span className="text-indigo-400 font-bold font-mono tabular-nums">{filters.min_ca} / 200</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={filters.min_ca}
              onChange={(e) => onChange({ min_ca: Number(e.target.value), page: 1 })}
              className="w-full text-indigo-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-slate-400">Asgari PA (Potansiyel)</span>
              <span className="text-amber-400 font-bold font-mono tabular-nums">{filters.min_pa} / 200</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={filters.min_pa}
              onChange={(e) => onChange({ min_pa: Number(e.target.value), page: 1 })}
              className="w-full text-amber-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-slate-400">Asgari Projeksiyon (Peak)</span>
              <span className="text-emerald-400 font-bold font-mono tabular-nums">{filters.min_projected_ca} / 200</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={filters.min_projected_ca}
              onChange={(e) => onChange({ min_projected_ca: Number(e.target.value), page: 1 })}
              className="w-full text-emerald-400 cursor-pointer"
            />
          </div>
        </div>

        {/* Tactical Role & Rating */}
        <div className="space-y-2.5 pt-2 border-t border-slate-800/60">
          <label className="block text-[11px] font-semibold text-slate-400">Taktiksel Rol</label>
          <div className="relative flex items-center">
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
              className="w-full h-8 bg-slate-900 border border-slate-800 rounded-lg pl-3 pr-7 text-xs text-slate-200 appearance-none focus:outline-none focus:border-cyan-500 cursor-pointer truncate"
            >
              {roles.map((r) => (
                <option key={r.key} value={r.key} className="bg-slate-900 text-slate-100">
                  {r.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 text-slate-500 pointer-events-none" />
          </div>

          {filters.role && (
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="text-slate-400">Asgari Rol Puanı</span>
                <span className="text-cyan-400 font-bold font-mono tabular-nums">%{filters.min_role_rating || 70}</span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                step={2}
                value={filters.min_role_rating || 70}
                onChange={(e) => onChange({ min_role_rating: Number(e.target.value), page: 1 })}
                className="w-full text-cyan-400 cursor-pointer"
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
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-slate-400">Asgari Tutarlılık</span>
              <span className="text-purple-400 font-bold font-mono tabular-nums">{filters.min_consistency || 0}+</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={filters.min_consistency || 0}
              onChange={(e) => onChange({ min_consistency: Number(e.target.value) || undefined, page: 1 })}
              className="w-full text-purple-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-slate-400">Asgari Önemli Maçlar</span>
              <span className="text-amber-400 font-bold font-mono tabular-nums">{filters.min_important_matches || 0}+</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={filters.min_important_matches || 0}
              onChange={(e) => onChange({ min_important_matches: Number(e.target.value) || undefined, page: 1 })}
              className="w-full text-amber-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-slate-400">Azami Sakatlık Eğilimi</span>
              <span className="text-rose-400 font-bold font-mono tabular-nums">{filters.max_injury_proneness || 20}</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={filters.max_injury_proneness || 20}
              onChange={(e) => onChange({ max_injury_proneness: Number(e.target.value) === 20 ? undefined : Number(e.target.value), page: 1 })}
              className="w-full text-rose-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-slate-400">Asgari Profesyonellik</span>
              <span className="text-blue-400 font-bold font-mono tabular-nums">{filters.min_professionalism || 0}+</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={filters.min_professionalism || 0}
              onChange={(e) => onChange({ min_professionalism: Number(e.target.value) || undefined, page: 1 })}
              className="w-full text-blue-400 cursor-pointer"
            />
          </div>
        </div>

        {/* Sorting options */}
        <div className="pt-2 border-t border-slate-800/60">
          <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Sıralama Ölçütü</label>
          <div className="flex gap-2">
            <div className="relative flex-1 flex items-center">
              <select
                value={filters.sort_by}
                onChange={(e) => onChange({ sort_by: e.target.value, page: 1 })}
                className="w-full h-8 bg-slate-900 border border-slate-800 rounded-lg pl-2.5 pr-6 text-xs text-slate-200 appearance-none focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                <option value="pa">Potansiyel (PA)</option>
                <option value="ca">Mevcut Yetenek (CA)</option>
                <option value="projected_ca">Projeksiyon (Peak CA)</option>
                <option value="role_rating">En İyi Rol Puanı</option>
                <option value="age">Yaş</option>
                <option value="value">Piyasa Değeri</option>
                <option value="consistency">Tutarlılık</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2 text-slate-500 pointer-events-none" />
            </div>
            <button
              onClick={() => onChange({ sort_desc: !filters.sort_desc, page: 1 })}
              className="h-8 px-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs font-semibold text-slate-300 hover:text-white whitespace-nowrap transition"
            >
              {filters.sort_desc ? '↓ Azalan' : '↑ Artan'}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
