import React from 'react';
import { PlayerSummary, ProjectionViewMode } from '../types/scout';
import {
  Star,
  ShieldAlert,
  TrendingUp,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Pencil,
} from 'lucide-react';

interface PlayerTableProps {
  players: PlayerSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  sortBy: string;
  sortDesc: boolean;
  onSortChange: (field: string) => void;
  onPageChange: (newPage: number) => void;
  onPageSizeChange: (newSize: number) => void;
  onSelectPlayer: (uid: number, initialMode?: ProjectionViewMode, openEditor?: boolean) => void;
  isShortlisted: (uid: number) => boolean;
  onToggleShortlist: (uid: number) => void;
  isLoading: boolean;
}

export const PlayerTable: React.FC<PlayerTableProps> = ({
  players,
  total,
  page,
  pageSize,
  totalPages,
  sortBy,
  sortDesc,
  onSortChange,
  onPageChange,
  onPageSizeChange,
  onSelectPlayer,
  isShortlisted,
  onToggleShortlist,
  isLoading,
}) => {
  const getAbilityColor = (val: number) => {
    if (val >= 165) return 'text-amber-300 font-bold';
    if (val >= 145) return 'text-emerald-400 font-bold';
    if (val >= 125) return 'text-cyan-400 font-semibold';
    if (val >= 100) return 'text-slate-200 font-medium';
    return 'text-slate-400';
  };

  const getRoleRatingBadge = (rating: number) => {
    if (rating >= 80) {
      return 'bg-amber-950/70 text-amber-300 border-amber-600/70 font-bold';
    } else if (rating >= 72) {
      return 'bg-emerald-950/70 text-emerald-300 border-emerald-600/70 font-semibold';
    } else if (rating >= 65) {
      return 'bg-cyan-950/70 text-cyan-300 border-cyan-700/60 font-medium';
    } else {
      return 'bg-slate-900 text-slate-400 border-slate-800';
    }
  };

  const renderSortIcon = (field: string) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-600 opacity-0 group-hover/th:opacity-100 transition-opacity shrink-0" />;
    }
    return sortDesc ? (
      <ArrowDown className="w-3 h-3 text-cyan-400 shrink-0" />
    ) : (
      <ArrowUp className="w-3 h-3 text-cyan-400 shrink-0" />
    );
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden select-none">
      {/* Table Container */}
      <div className="flex-1 overflow-auto relative">
        {isLoading && (
          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px] z-20 flex items-center justify-center">
            <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 px-5 py-3 rounded-xl shadow-2xl">
              <div className="w-5 h-5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs font-semibold text-slate-200">Veriler filtreleniyor...</span>
            </div>
          </div>
        )}

        <table className="w-full min-w-[1000px] table-fixed text-left border-collapse text-xs">
          <thead className="sticky top-0 bg-slate-900 z-10 border-b border-slate-800 text-[11px] font-semibold text-slate-400">
            <tr className="h-10">
              <th className="px-1 w-10 text-center align-middle"><Star className="w-3.5 h-3.5 inline text-slate-500" /></th>

              <th
                onClick={() => onSortChange('name')}
                className="px-3 align-middle cursor-pointer hover:text-slate-200 transition-colors group/th"
              >
                <div className="flex items-center gap-1.5">
                  <span>Oyuncu</span>
                  {renderSortIcon('name')}
                </div>
              </th>

              <th className="px-3 w-[116px] 2xl:w-[170px] align-middle">Kulüp</th>

              <th
                onClick={() => onSortChange('age')}
                className="px-1 w-12 text-center align-middle cursor-pointer hover:text-slate-200 transition-colors group/th"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Yaş</span>
                  {renderSortIcon('age')}
                </div>
              </th>

              <th
                onClick={() => onSortChange('ca')}
                className="px-3 w-[92px] align-middle cursor-pointer hover:text-slate-200 transition-colors group/th"
              >
                <div className="flex items-center gap-1">
                  <span>CA</span>
                  {renderSortIcon('ca')}
                </div>
              </th>

              <th
                onClick={() => onSortChange('pa')}
                className="px-3 w-[92px] align-middle cursor-pointer hover:text-slate-200 transition-colors group/th"
              >
                <div className="flex items-center gap-1">
                  <span>PA</span>
                  {renderSortIcon('pa')}
                </div>
              </th>

              <th
                onClick={() => onSortChange('projected_ca')}
                className="px-3 w-[116px] align-middle cursor-pointer hover:text-slate-200 transition-colors group/th"
              >
                <div className="flex items-center gap-1">
                  <span>Projeksiyon</span>
                  {renderSortIcon('projected_ca')}
                </div>
              </th>

              <th
                onClick={() => onSortChange('role_rating')}
                className="px-3 w-[160px] 2xl:w-[230px] align-middle cursor-pointer hover:text-slate-200 transition-colors group/th"
              >
                <div className="flex items-center gap-1.5">
                  <span>En İyi Rol</span>
                  {renderSortIcon('role_rating')}
                </div>
              </th>

              <th className="hidden min-[1440px]:table-cell px-3 w-[128px] align-middle">Kişilik</th>

              <th
                onClick={() => onSortChange('consistency')}
                className="px-1 w-[76px] text-center align-middle cursor-pointer hover:text-slate-200 transition-colors group/th"
                title="Tutarlılık (Consistency) / Sakatlık Riski"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Gizli</span>
                  {renderSortIcon('consistency')}
                </div>
              </th>

              <th
                onClick={() => onSortChange('value')}
                className="pl-2 pr-4 w-[112px] text-right align-middle cursor-pointer hover:text-slate-200 transition-colors group/th"
              >
                <div className="flex items-center justify-end gap-1">
                  {renderSortIcon('value')}
                  <span>Değer</span>
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/40">
            {players.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-16 text-center text-slate-500">
                  <div className="max-w-xs mx-auto space-y-2">
                    <Sparkles className="w-8 h-8 mx-auto text-slate-600" />
                    <p className="font-semibold text-slate-400">Filtrelere uygun oyuncu bulunamadı</p>
                    <p className="text-[11px]">Sol paneldeki filtreleri esnetmeyi veya farklı bir arama yapmayı deneyin.</p>
                  </div>
                </td>
              </tr>
            ) : (
              players.map((p) => {
                const shortlisted = isShortlisted(p.uid);
                const bestRole = p.best_role;
                const proj = p.projected;

                return (
                  <tr
                    key={p.uid}
                    onClick={() => onSelectPlayer(p.uid)}
                    className="h-[52px] hover:bg-slate-800/50 cursor-pointer transition-colors group"
                  >
                    {/* Star Button */}
                    <td
                      className="px-1 text-center align-middle"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleShortlist(p.uid);
                      }}
                    >
                      <button className="w-7 h-7 rounded-md inline-flex items-center justify-center text-slate-600 hover:text-amber-400 hover:bg-slate-800/70 transition">
                        <Star
                          className={`w-4 h-4 ${
                            shortlisted
                              ? 'fill-amber-400 text-amber-400'
                              : 'group-hover:text-slate-400'
                          }`}
                        />
                      </button>
                    </td>

                    {/* Name & Positions */}
                    <td className="px-3 align-middle">
                      <div className="relative flex items-center min-w-0">
                        <div
                          className="min-w-0 flex-1 font-semibold text-[13px] text-slate-50 group-hover:text-cyan-400 transition-colors truncate leading-tight"
                          title={p.name}
                        >
                          {p.name}
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectPlayer(p.uid, 'current', true);
                          }}
                          title="Oyuncuyu Editörde Düzenle"
                          className="hidden group-hover:flex absolute right-0 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-cyan-950 hover:bg-cyan-500 text-cyan-300 hover:text-slate-950 border border-cyan-700/60 transition items-center gap-1 text-[9px] font-bold shadow-[-8px_0_8px_0_rgba(15,23,42,0.9)]"
                        >
                          <Pencil className="w-2.5 h-2.5" />
                          <span>Düzenle</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-1 mt-1 overflow-hidden">
                        {p.needs_squad_repair && (
                          <span
                            title="Oyuncu kulübün kadro dizisinde eksik — oyun içi kadroda görünmez. Düzenle veya Kiralık Merkezinden onarın."
                            className="px-1.5 py-0.5 rounded text-[9px] leading-none font-bold border bg-amber-950/90 text-amber-300 border-amber-600/80 shrink-0"
                          >
                            Kadro Eksik
                          </span>
                        )}
                        {p.on_loan && (
                          <span
                            title={`Kiralık • Asıl Kulüp: ${p.loan_info?.parent_club_name || 'Bilinmiyor'} (Bitiş: ${p.loan_info?.loan_end || '?'})`}
                            className="px-1.5 py-0.5 rounded text-[9px] leading-none font-bold border bg-sky-950/90 text-sky-300 border-sky-700/70 shrink-0"
                          >
                            Kiralık
                          </span>
                        )}
                        {p.is_injured && p.active_injury && (
                          <span
                            title={`${p.active_injury.type_name} (${p.active_injury.days_remaining_min}-${p.active_injury.days_remaining_max} gün)`}
                            className={`px-1.5 py-0.5 rounded text-[9px] leading-none font-bold border ${
                              p.active_injury.days_remaining_max <= 1
                                ? 'bg-emerald-950/90 text-emerald-300 border-emerald-700/60'
                                : 'bg-rose-950/90 text-rose-300 border-rose-700/70'
                            }`}
                          >
                            {p.active_injury.days_remaining_max <= 1
                              ? '1 gün'
                              : `${p.active_injury.days_remaining_max} gün`}
                          </span>
                        )}
                        {p.natural_positions.slice(0, 3).map((pos) => (
                          <span
                            key={pos}
                            className="px-1.5 py-0.5 rounded font-mono text-[10px] leading-none font-semibold bg-slate-800/90 text-slate-300 border border-slate-700/60"
                          >
                            {pos}
                          </span>
                        ))}
                      </div>
                    </td>

                    {/* Club */}
                    <td className="px-3 align-middle">
                      <div className="text-slate-300 truncate" title={p.club_name}>
                        {p.club_name}
                      </div>
                    </td>

                    {/* Age */}
                    <td className="px-2 text-center align-middle font-mono text-[12px] text-slate-300 font-medium">
                      {p.age}
                    </td>

                    {/* CA */}
                    <td className="px-3 align-middle">
                      <div className="flex items-baseline justify-between text-[14px] font-semibold leading-none mb-1.5 font-mono">
                        <span className={getAbilityColor(p.ca)}>{p.ca}</span>
                        <span className="text-[11px] font-normal text-slate-600">/200</span>
                      </div>
                      <div className="w-full h-[3px] bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{ width: `${Math.min(100, (p.ca / 200) * 100)}%` }}
                        />
                      </div>
                    </td>

                    {/* PA */}
                    <td
                      className="px-3 align-middle hover:bg-amber-950/30 transition-colors"
                      title="Tam Potansiyel (PA) tahmini özelliklerini görmek için tıklayın"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPlayer(p.uid, 'full_pa');
                      }}
                    >
                      <div className="flex items-baseline justify-between text-[14px] font-semibold leading-none mb-1.5 font-mono">
                        <span className={getAbilityColor(p.pa)}>{p.pa}</span>
                        {p.ca_pa_gap > 0 ? (
                          <span className="text-[12px] text-emerald-400 font-semibold">
                            +{p.ca_pa_gap}
                          </span>
                        ) : (
                          <span className="text-[11px] font-normal text-slate-600">/200</span>
                        )}
                      </div>
                      <div className="w-full h-[3px] bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full"
                          style={{ width: `${Math.min(100, (p.pa / 200) * 100)}%` }}
                        />
                      </div>
                    </td>

                    {/* Projected CA */}
                    <td
                      className="px-3 align-middle hover:bg-emerald-950/30 transition-colors"
                      title="Projeksiyon (Zirve Potansiyel) tahmini özelliklerini görmek için tıklayın"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPlayer(p.uid, 'projected_peak');
                      }}
                    >
                      <div className="flex items-center gap-1.5 leading-none mb-1 font-mono tabular-nums">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="font-semibold text-emerald-300 text-[14px]">
                          {proj?.projected_ca || p.ca}
                        </span>
                        {proj?.projected_gain > 0 && (
                          <span className="text-[12px] text-emerald-400/80 font-medium">
                            (+{proj.projected_gain})
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] leading-none text-slate-500 whitespace-nowrap tabular-nums">
                        Zirve yaşı: {proj?.peak_age || p.age}
                      </div>
                    </td>

                    {/* Best Role */}
                    <td className="px-3 align-middle">
                      {bestRole ? (
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-12 text-center py-0.5 rounded text-[10px] leading-tight border font-mono tabular-nums shrink-0 ${getRoleRatingBadge(
                              bestRole.rating
                            )}`}
                          >
                            {bestRole.rating.toFixed(1)}%
                          </span>
                          <span
                            className="text-slate-300 truncate font-medium"
                            title={`${bestRole.role} (${bestRole.name_tr})`}
                          >
                            {bestRole.role}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>

                    {/* Personality */}
                    <td className="hidden min-[1440px]:table-cell px-3 align-middle">
                      <div className="text-slate-400 truncate" title={p.personality_title}>
                        {p.personality_title}
                      </div>
                    </td>

                    {/* Hidden summary: Consistency & Injury risk */}
                    <td className="px-2 text-center align-middle">
                      <div className="inline-flex items-center justify-center gap-1">
                        <span
                          className={`w-10 text-center py-0.5 rounded bg-slate-900/90 border border-slate-800 font-mono tabular-nums text-[10px] font-bold ${
                            p.hidden.consistency >= 15 ? 'text-purple-400 border-purple-800/50' : 'text-slate-400'
                          }`}
                          title={`Tutarlılık (Consistency): ${p.hidden.consistency}/20`}
                        >
                          C:{p.hidden.consistency}
                        </span>
                        <span className="w-4 h-4 inline-flex items-center justify-center shrink-0">
                          {p.hidden.injury_proneness >= 14 ? (
                            <span title={`Yüksek Sakatlık Eğilimi: ${p.hidden.injury_proneness}/20`}>
                              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                            </span>
                          ) : (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-slate-800"
                              title={`Sakatlık Eğilimi Normal: ${p.hidden.injury_proneness}/20`}
                            />
                          )}
                        </span>
                      </div>
                    </td>

                    {/* Value */}
                    <td className="pl-2 pr-4 text-right align-middle font-mono text-[12px] tabular-nums whitespace-nowrap text-slate-200 font-medium">
                      {p.transfer_value_display}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="h-12 border-t border-slate-800 bg-slate-900 px-5 flex items-center justify-between text-xs text-slate-400 shrink-0 select-none">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="font-sans">
            Toplam <strong className="text-slate-200 font-mono">{total.toLocaleString('tr-TR')}</strong> oyuncudan
          </span>
          <span className="text-slate-500">
            {total > 0 ? (page - 1) * pageSize + 1 : 0} – {Math.min(page * pageSize, total)} arası gösteriliyor
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Page size selector */}
          <div className="flex items-center gap-1.5">
            <span>Sayfa Başına:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-7 bg-slate-900 border border-slate-800 rounded-md px-2 text-slate-200 font-mono tabular-nums focus:outline-none focus:border-cyan-500"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          {/* Page navigation */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-800 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 font-mono tabular-nums text-slate-200 min-w-[72px] text-center">
              {page} / {totalPages || 1}
            </span>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-800 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
