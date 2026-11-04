import React from 'react';
import { PlayerSummary, ProjectionViewMode } from '../types/scout';
import { Star, ShieldAlert, Award, TrendingUp, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';

interface PlayerTableProps {
  players: PlayerSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onPageSizeChange: (newSize: number) => void;
  onSelectPlayer: (uid: number, initialMode?: ProjectionViewMode) => void;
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
  onPageChange,
  onPageSizeChange,
  onSelectPlayer,
  isShortlisted,
  onToggleShortlist,
  isLoading
}) => {
  const getAbilityColor = (val: number) => {
    if (val >= 165) return 'text-amber-300 font-extrabold';
    if (val >= 145) return 'text-emerald-400 font-bold';
    if (val >= 125) return 'text-cyan-400 font-semibold';
    if (val >= 100) return 'text-slate-200';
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

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0a0d14] overflow-hidden select-none">
      {/* Table Container */}
      <div className="flex-1 overflow-auto relative">
        {isLoading && (
          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px] z-10 flex items-center justify-center">
            <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 px-5 py-3 rounded-xl shadow-2xl">
              <div className="w-5 h-5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs font-semibold text-slate-200">Veriler filtreleniyor...</span>
            </div>
          </div>
        )}

        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 bg-[#0e131d]/95 backdrop-blur z-10 border-b border-slate-800 text-[11px] font-semibold text-slate-400">
            <tr>
              <th className="py-2.5 px-3 w-10 text-center">⭐</th>
              <th className="py-2.5 px-3">Oyuncu</th>
              <th className="py-2.5 px-3">Kulüp</th>
              <th className="py-2.5 px-2 text-center w-12">Yaş</th>
              <th className="py-2.5 px-3 w-28">CA (Mevcut)</th>
              <th className="py-2.5 px-3 w-28">PA (Potansiyel)</th>
              <th className="py-2.5 px-3 w-32">🚀 Projeksiyon</th>
              <th className="py-2.5 px-3">En İyi Rol</th>
              <th className="py-2.5 px-3">Kişilik</th>
              <th className="py-2.5 px-2 text-center w-16" title="Tutarlılık / Sakatlık Riski">Gizli</th>
              <th className="py-2.5 px-3 text-right">Piyasa Değeri</th>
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
                    className="hover:bg-slate-800/50 cursor-pointer transition-colors group"
                  >
                    {/* Star Button */}
                    <td
                      className="py-2 px-3 text-center"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleShortlist(p.uid);
                      }}
                    >
                      <button className="text-slate-600 hover:text-amber-400 transition">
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
                    <td className="py-2 px-3">
                      <div className="font-bold text-slate-100 group-hover:text-cyan-400 transition-colors">
                        {p.name}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        {p.natural_positions.slice(0, 2).map((pos) => (
                          <span
                            key={pos}
                            className="px-1 py-0.2 rounded text-[9px] uppercase font-bold bg-slate-800 text-slate-400 border border-slate-700/60"
                          >
                            {pos}
                          </span>
                        ))}
                      </div>
                    </td>

                    {/* Club */}
                    <td className="py-2 px-3 text-slate-300 truncate max-w-[130px]" title={p.club_name}>
                      {p.club_name}
                    </td>

                    {/* Age */}
                    <td className="py-2 px-2 text-center font-mono text-slate-300">
                      {p.age}
                    </td>

                    {/* CA */}
                    <td className="py-2 px-3">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className={getAbilityColor(p.ca)}>{p.ca}</span>
                        <span className="text-[10px] text-slate-500">/ 200</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{ width: `${(p.ca / 200) * 100}%` }}
                        />
                      </div>
                    </td>

                    {/* PA */}
                    <td
                      className="py-2 px-3 hover:bg-amber-950/30 transition-colors"
                      title="Tam Potansiyel (PA) tahmini özelliklerini görmek için tıklayın"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPlayer(p.uid, 'full_pa');
                      }}
                    >
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className={getAbilityColor(p.pa)}>{p.pa}</span>
                        {p.ca_pa_gap > 0 && (
                          <span className="text-[10px] text-emerald-400 font-semibold font-mono">
                            +{p.ca_pa_gap}
                          </span>
                        )}
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full"
                          style={{ width: `${(p.pa / 200) * 100}%` }}
                        />
                      </div>
                    </td>

                    {/* Projected CA */}
                    <td
                      className="py-2 px-3 hover:bg-emerald-950/30 transition-colors"
                      title="Projeksiyon (Zirve Potansiyel) tahmini özelliklerini görmek için tıklayın"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPlayer(p.uid, 'projected_peak');
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="font-bold text-emerald-300 font-mono text-[11px] underline decoration-emerald-700/60 underline-offset-2">
                          {proj?.projected_ca || p.ca}
                        </span>
                        {proj?.projected_gain > 0 && (
                          <span className="text-[10px] text-slate-400 font-medium">
                            (+{proj.projected_gain})
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Hedef Yaş: {proj?.peak_age || p.age} • Tahmin →
                      </div>
                    </td>

                    {/* Best Role */}
                    <td className="py-2 px-3">
                      {bestRole ? (
                        <div className="flex items-center gap-1.5">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] border ${getRoleRatingBadge(bestRole.rating)}`}>
                            {bestRole.rating}%
                          </span>
                          <span className="text-slate-300 truncate max-w-[130px] font-medium" title={bestRole.name_tr}>
                            {bestRole.role}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>

                    {/* Personality */}
                    <td className="py-2 px-3 text-slate-400 truncate max-w-[120px]" title={p.personality_title}>
                      {p.personality_title}
                    </td>

                    {/* Hidden summary: Consistency & Injury risk */}
                    <td className="py-2 px-2 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <span
                          className={`font-mono text-[10px] font-bold ${
                            p.hidden.consistency >= 15 ? 'text-purple-400' : 'text-slate-400'
                          }`}
                          title={`Tutarlılık (Consistency): ${p.hidden.consistency}/20`}
                        >
                          C:{p.hidden.consistency}
                        </span>
                        {p.hidden.injury_proneness >= 14 && (
                          <span title={`Yüksek Sakatlık Eğilimi: ${p.hidden.injury_proneness}/20`}>
                            <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Value */}
                    <td className="py-2 px-3 text-right font-mono text-slate-200">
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
      <div className="h-12 border-t border-slate-800 bg-[#0e131d] px-6 flex items-center justify-between text-xs text-slate-400 shrink-0 select-none">
        <div className="flex items-center gap-2">
          <span>Toplam <strong className="text-slate-200">{total.toLocaleString()}</strong> oyuncudan</span>
          <span className="text-slate-500">
            {total > 0 ? (page - 1) * pageSize + 1 : 0} - {Math.min(page * pageSize, total)} arası gösteriliyor
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Page size selector */}
          <div className="flex items-center gap-1.5">
            <span>Sayfa Başına:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 focus:outline-none"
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
              className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono text-slate-200">
              {page} / {totalPages || 1}
            </span>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
