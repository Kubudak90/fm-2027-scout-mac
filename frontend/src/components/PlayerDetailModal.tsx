import React, { useState, useEffect } from 'react';
import { PlayerDetail, ProjectionViewMode } from '../types/scout';
import { RadarChart } from './RadarChart';
import { PitchMap } from './PitchMap';
import {
  X, Star, ShieldAlert, Award, TrendingUp, Sparkles, CheckCircle2,
  DollarSign, Activity, Compass, Footprints, Flame, Zap
} from 'lucide-react';

interface PlayerDetailModalProps {
  player: PlayerDetail | null;
  initialViewMode?: ProjectionViewMode;
  onClose: () => void;
  isShortlisted: boolean;
  onToggleShortlist: () => void;
}

export const PlayerDetailModal: React.FC<PlayerDetailModalProps> = ({
  player,
  initialViewMode = 'current',
  onClose,
  isShortlisted,
  onToggleShortlist
}) => {
  const [activeTab, setActiveTab] = useState<'attributes' | 'roles' | 'hidden'>('attributes');
  const [viewMode, setViewMode] = useState<ProjectionViewMode>(initialViewMode);

  useEffect(() => {
    if (!player) return;
    if (
      initialViewMode === 'projected_peak' &&
      (player.projection_views?.projected_peak.ca_gain || 0) === 0 &&
      (player.projection_views?.full_pa.ca_gain || 0) > 0
    ) {
      setViewMode('full_pa');
    } else {
      setViewMode(initialViewMode);
    }
  }, [player, initialViewMode]);

  if (!player) return null;

  const activeProjection =
    viewMode === 'full_pa'
      ? player.projection_views?.full_pa
      : viewMode === 'projected_peak'
      ? player.projection_views?.projected_peak
      : undefined;

  const displayAttrs = activeProjection ? activeProjection.attributes : player.attributes;
  const attrDeltas = activeProjection ? activeProjection.deltas : {};
  const displayRadar = activeProjection ? activeProjection.radar : player.radar;
  const displayRoles = activeProjection ? activeProjection.roles : player.roles;

  // Map current role ratings by role name for delta comparison
  const currentRoleMap: Record<string, number> = {};
  for (const r of player.roles) {
    currentRoleMap[r.role] = r.rating;
  }

  const getAttrBadge = (val: number = 10) => {
    if (val >= 16) {
      return 'bg-emerald-950 text-emerald-400 font-bold border border-emerald-700/60';
    } else if (val >= 13) {
      return 'bg-cyan-950 text-cyan-300 font-semibold border border-cyan-700/50';
    } else if (val >= 10) {
      return 'bg-amber-950/60 text-amber-300 font-medium border border-amber-800/40';
    } else {
      return 'bg-slate-900 text-slate-500 border border-slate-800';
    }
  };

  const getRoleRatingBadge = (rating: number) => {
    if (rating >= 80) return 'bg-amber-950 text-amber-300 border-amber-600 font-bold';
    if (rating >= 72) return 'bg-emerald-950 text-emerald-300 border-emerald-600 font-semibold';
    if (rating >= 65) return 'bg-cyan-950 text-cyan-300 border-cyan-700 font-medium';
    return 'bg-slate-900 text-slate-400 border-slate-800';
  };

  const technicalAttrs = [
    { key: 'corners', label: 'Korner' },
    { key: 'crossing', label: 'Orta Açma' },
    { key: 'dribbling', label: 'Dribling' },
    { key: 'finishing', label: 'Bitiricilik' },
    { key: 'first_touch', label: 'İlk Temas' },
    { key: 'free_kick_taking', label: 'Serbest Vuruş' },
    { key: 'heading', label: 'Kafa Vuruşu' },
    { key: 'long_shots', label: 'Uzaktan Şut' },
    { key: 'long_throws', label: 'Uzun Taç' },
    { key: 'marking', label: 'Markaj' },
    { key: 'passing', label: 'Pas' },
    { key: 'penalty_taking', label: 'Penaltı' },
    { key: 'tackling', label: 'Top Kapma' },
    { key: 'technique', label: 'Teknik' },
  ];

  const mentalAttrs = [
    { key: 'aggression', label: 'Agresiflik' },
    { key: 'anticipation', label: 'Önceden Sezme' },
    { key: 'bravery', label: 'Cesaret' },
    { key: 'composure', label: 'Soğukkanlılık' },
    { key: 'concentration', label: 'Konsantrasyon' },
    { key: 'decisions', label: 'Karar Alma' },
    { key: 'determination', label: 'Kararlılık' },
    { key: 'flair', label: 'Özel Yetenek' },
    { key: 'leadership', label: 'Liderlik' },
    { key: 'off_the_ball', label: 'Topsuz Alan' },
    { key: 'positioning', label: 'Pozisyon Alma' },
    { key: 'teamwork', label: 'Takım Oyunu' },
    { key: 'vision', label: 'Vizyon' },
    { key: 'work_rate', label: 'Çalışkanlık' },
  ];

  const physicalAttrs = [
    { key: 'acceleration', label: 'Hızlanma' },
    { key: 'agility', label: 'Çeviklik' },
    { key: 'balance', label: 'Denge' },
    { key: 'jumping_reach', label: 'Zıplama' },
    { key: 'natural_fitness', label: 'Doğal Form' },
    { key: 'pace', label: 'Hız' },
    { key: 'stamina', label: 'Dayanıklılık' },
    { key: 'strength', label: 'Güç' },
  ];

  const gkAttrs = [
    { key: 'aerial_reach', label: 'Hava Hakimiyeti' },
    { key: 'command_of_area', label: 'Ceza Sahası Hakimiyeti' },
    { key: 'communication', label: 'İletişim' },
    { key: 'eccentricity', label: 'Eksantriklik' },
    { key: 'handling', label: 'Elle Kontrol' },
    { key: 'kicking', label: 'Degaj' },
    { key: 'one_on_ones', label: 'Bire Bir' },
    { key: 'punching', label: 'Yumruklama' },
    { key: 'reflexes', label: 'Refleksler' },
    { key: 'rushing_out', label: 'Açılma' },
    { key: 'throwing', label: 'Top Fırlatma' },
  ];

  const isGoalkeeper = (player.positions?.gk || 0) >= 15;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 select-none">
      <div className="bg-[#0f1420] border border-slate-700/80 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800 bg-[#131928] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-600 via-indigo-600 to-purple-600 flex items-center justify-center text-white font-extrabold text-2xl shadow-lg shadow-indigo-500/20">
              {player.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-white tracking-wide">
                  {player.full_name || player.name}
                </h2>
                <button
                  onClick={onToggleShortlist}
                  className="p-1 rounded-lg hover:bg-slate-800 transition"
                  title={isShortlisted ? 'İzleme listesinden çıkar' : 'İzleme listesine ekle'}
                >
                  <Star className={`w-5 h-5 ${isShortlisted ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-300 mt-1">
                <span className="font-semibold text-cyan-400">{player.club_name}</span>
                <span>•</span>
                <span>{player.age} Yaş</span>
                {player.height_cm && (
                  <>
                    <span>•</span>
                    <span>{player.height_cm} cm</span>
                  </>
                )}
                <span>•</span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-medium">
                  {player.personality_title}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700 flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Ability & Projection Bar (Clickable Cards to Switch View Mode) */}
        <div className="grid grid-cols-4 gap-4 p-4 bg-[#111623] border-b border-slate-800/80 text-xs shrink-0">
          {/* Current CA */}
          <div
            onClick={() => setViewMode('current')}
            title="Mevcut özellikleri görmek için tıklayın"
            className={`rounded-xl p-3 flex flex-col justify-between cursor-pointer transition-all border ${
              viewMode === 'current'
                ? 'bg-indigo-950/50 border-indigo-500 shadow-lg shadow-indigo-500/15 ring-1 ring-indigo-500/50'
                : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-300">⚡ Mevcut Yetenek (CA)</span>
              {viewMode === 'current' && (
                <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-indigo-500/30 text-indigo-300 border border-indigo-500/40">
                  Aktif Görünüm
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-indigo-400">{player.ca}</span>
              <span className="text-slate-500 font-mono">/ 200</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2">
              <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${(player.ca / 200) * 100}%` }} />
            </div>
          </div>

          {/* Potential PA (Click to view Full Potential attributes) */}
          <div
            onClick={() => setViewMode(viewMode === 'full_pa' ? 'current' : 'full_pa')}
            title="Oyuncunun 100% Tam Potansiyel (PA) özellik tahminini görmek için tıklayın"
            className={`rounded-xl p-3 flex flex-col justify-between cursor-pointer transition-all border ${
              viewMode === 'full_pa'
                ? 'bg-amber-950/50 border-amber-500 shadow-lg shadow-amber-500/15 ring-1 ring-amber-500/50'
                : 'bg-slate-900/90 border-slate-800 hover:border-amber-600/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-300">🔥 Tam Potansiyel (PA)</span>
              <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                {viewMode === 'full_pa' ? 'Aktif Görünüm' : 'Tahmini Gör'}
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-amber-400">{player.pa}</span>
              <span className="text-slate-500 font-mono">/ 200</span>
              {player.ca_pa_gap > 0 && (
                <span className="text-xs font-bold text-emerald-400 font-mono">+{player.ca_pa_gap}</span>
              )}
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2">
              <div className="h-full bg-amber-500 rounded-full" style={{ width: `${(player.pa / 200) * 100}%` }} />
            </div>
          </div>

          {/* Projected CA (Click to view Realistic Peak CA attributes) */}
          <div
            onClick={() => {
              if (viewMode === 'projected_peak') {
                setViewMode('current');
              } else if (
                (player.projection_views?.projected_peak.ca_gain || 0) === 0 &&
                (player.projection_views?.full_pa.ca_gain || 0) > 0
              ) {
                setViewMode('full_pa');
              } else {
                setViewMode('projected_peak');
              }
            }}
            title="Oyuncunun Tahmini Zirve (Projeksiyon) özelliklerini görmek için tıklayın"
            className={`rounded-xl p-3 flex flex-col justify-between cursor-pointer transition-all border ${
              viewMode === 'projected_peak'
                ? 'bg-emerald-950/50 border-emerald-500 shadow-lg shadow-emerald-500/15 ring-1 ring-emerald-500/50'
                : 'bg-slate-900/90 border-slate-800 hover:border-emerald-600/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-300">🚀 Projeksiyon (Peak CA)</span>
              <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                {viewMode === 'projected_peak' ? 'Aktif Görünüm' : `%${player.projected.growth_efficiency} Verim`}
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-emerald-300">{player.projected.projected_ca}</span>
              <span className="text-slate-400 font-medium">Hedef Yaş: {player.projected.peak_age}</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              {player.projected.reaches_full_pa ? (
                <span className="text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Tavan PA seviyesine ulaşır (Tıkla)
                </span>
              ) : (
                <span>Tahmini gelişim: +{player.projected.projected_gain} CA (Özellikler için tıkla)</span>
              )}
            </div>
          </div>

          {/* Transfer & Contract */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-slate-400">Piyasa Değeri & Maaş</span>
            <div className="mt-1">
              <div className="text-base font-bold text-slate-100 font-mono">{player.transfer_value_display}</div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                Maaş: {player.wage ? `€${player.wage.toLocaleString()}/hf` : 'Bilinmiyor'} • Bitiş: {player.contract_end}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-400">
              <Footprints className="w-3 h-3 text-cyan-400" />
              <span>Sol Ayak: {player.left_foot}/20</span>
              <span>•</span>
              <span>Sağ Ayak: {player.right_foot}/20</span>
            </div>
          </div>
        </div>

        {/* Tab Navigation + Projection Mode Switcher */}
        <div className="flex items-center justify-between px-6 pt-2.5 pb-0 bg-[#0f1420] border-b border-slate-800/80 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('attributes')}
              className={`pb-2.5 px-3 font-semibold border-b-2 transition ${
                activeTab === 'attributes'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Özellikler & Radar
            </button>
            <button
              onClick={() => setActiveTab('roles')}
              className={`pb-2.5 px-3 font-semibold border-b-2 transition ${
                activeTab === 'roles'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Taktiksel Rol Uyumu ({displayRoles.length})
            </button>
            <button
              onClick={() => setActiveTab('hidden')}
              className={`pb-2.5 px-3 font-semibold border-b-2 transition ${
                activeTab === 'hidden'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Gizli Özellikler & Kişilik
            </button>
          </div>

          {/* Quick View Mode Pill Switcher */}
          <div className="flex items-center gap-1.5 pb-2">
            <span className="text-[11px] text-slate-400 mr-1">Özellik Modu:</span>
            <button
              onClick={() => setViewMode('current')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                viewMode === 'current'
                  ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              ⚡ Mevcut ({player.ca})
            </button>
            <button
              onClick={() => setViewMode('projected_peak')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                viewMode === 'projected_peak'
                  ? 'bg-emerald-600 text-white border-emerald-400 shadow-sm'
                  : 'bg-slate-900 text-emerald-300 border-emerald-900/60 hover:bg-emerald-950/50'
              }`}
            >
              🚀 Projeksiyon ({player.projected.projected_ca})
            </button>
            <button
              onClick={() => setViewMode('full_pa')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                viewMode === 'full_pa'
                  ? 'bg-amber-500 text-black border-amber-300 shadow-sm font-bold'
                  : 'bg-slate-900 text-amber-300 border-amber-900/60 hover:bg-amber-950/50'
              }`}
            >
              🔥 Tam Potansiyel ({player.pa})
            </button>
          </div>
        </div>

        {/* Active Projection Summary Banner */}
        {viewMode !== 'current' && activeProjection && (
          <div
            className={`px-6 py-2.5 border-b flex items-center justify-between text-xs shrink-0 ${
              viewMode === 'full_pa'
                ? 'bg-amber-950/40 border-amber-700/50 text-amber-200'
                : 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {viewMode === 'full_pa' ? (
                <Flame className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>
                <strong>
                  {viewMode === 'full_pa'
                    ? `Tam Potansiyel (Max PA: ${activeProjection.target_ca})`
                    : `Gerçekçi Zirve Projeksiyonu (${player.projected.peak_age} Yaş • Peak CA: ${activeProjection.target_ca})`}
                </strong>{' '}
                simülasyonu aktif:{' '}
                {activeProjection.ca_gain > 0 ? (
                  <span>
                    Mevcut yetenek üzerine <strong>+{activeProjection.ca_gain} CA</strong> (toplam{' '}
                    <strong>+{activeProjection.total_points_added}</strong> özellik puanı) oyuncunun mevki ve rol ağırlıklarına göre dağıtıldı.
                  </span>
                ) : (
                  <span>Oyuncu halihazırda bu yetenek tavanına ulaşmış durumda.</span>
                )}
              </span>
            </div>
            <button
              onClick={() => setViewMode('current')}
              className="text-[11px] underline hover:text-white shrink-0 ml-4"
            >
              Mevcut Özelliklere Dön
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#0c101a]">
          {activeTab === 'attributes' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Radar Chart & Pitch Map */}
              <div className="lg:col-span-5 flex flex-col gap-6 items-center">
                {/* Radar Hexagon */}
                <div className="w-full bg-[#131926] border border-slate-800 rounded-xl p-4 flex flex-col items-center">
                  <div className="flex items-center justify-between w-full mb-2">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                      Yetenek Dağılımı (Radar)
                    </h4>
                    {viewMode !== 'current' && (
                      <span className="text-[10px] text-slate-400">
                        Kesikli: Mevcut • Dolgulu: {viewMode === 'full_pa' ? 'Tam PA' : 'Projeksiyon'}
                      </span>
                    )}
                  </div>
                  <RadarChart
                    scores={displayRadar}
                    baseScores={player.radar}
                    mode={viewMode}
                    size={230}
                  />
                </div>

                {/* Pitch Map */}
                <div className="w-full bg-[#131926] border border-slate-800 rounded-xl p-4 flex flex-col items-center">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                    Mevki Yetkinlikleri (Pitch)
                  </h4>
                  <PitchMap positions={player.positions} />
                </div>
              </div>

              {/* Right Column: 36 Grouped Attributes */}
              <div className="lg:col-span-7 space-y-4">
                {/* Technical / Goalkeeping */}
                <div className="bg-[#131926] border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-3">
                    {isGoalkeeper ? 'Kalecilik Özellikleri' : 'Teknik Özellikler'}
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {(isGoalkeeper ? gkAttrs : technicalAttrs).map((attr) => {
                      const val = displayAttrs[attr.key] || 10;
                      const baseVal = player.attributes[attr.key] || 10;
                      const delta = attrDeltas[attr.key] || 0;
                      return (
                        <div
                          key={attr.key}
                          className={`flex items-center justify-between py-1 px-2 rounded ${
                            delta > 0 ? 'bg-emerald-950/30 border border-emerald-800/40' : 'bg-slate-900/60'
                          }`}
                        >
                          <span className={delta > 0 ? 'text-slate-200 font-medium' : 'text-slate-400'}>
                            {attr.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {delta > 0 && (
                              <>
                                <span className="text-[10px] text-slate-500 font-mono">{baseVal}→</span>
                                <span className="text-[10px] font-bold text-emerald-400 font-mono">
                                  +{delta}
                                </span>
                              </>
                            )}
                            <span className={`w-7 text-center py-0.5 rounded text-xs ${getAttrBadge(val)}`}>
                              {val}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Mental */}
                <div className="bg-[#131926] border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-3">
                    Zihinsel Özellikler
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {mentalAttrs.map((attr) => {
                      const val = displayAttrs[attr.key] || 10;
                      const baseVal = player.attributes[attr.key] || 10;
                      const delta = attrDeltas[attr.key] || 0;
                      return (
                        <div
                          key={attr.key}
                          className={`flex items-center justify-between py-1 px-2 rounded ${
                            delta > 0 ? 'bg-emerald-950/30 border border-emerald-800/40' : 'bg-slate-900/60'
                          }`}
                        >
                          <span className={delta > 0 ? 'text-slate-200 font-medium' : 'text-slate-400'}>
                            {attr.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {delta > 0 && (
                              <>
                                <span className="text-[10px] text-slate-500 font-mono">{baseVal}→</span>
                                <span className="text-[10px] font-bold text-emerald-400 font-mono">
                                  +{delta}
                                </span>
                              </>
                            )}
                            <span className={`w-7 text-center py-0.5 rounded text-xs ${getAttrBadge(val)}`}>
                              {val}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Physical */}
                <div className="bg-[#131926] border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-3">
                    Fiziksel Özellikler
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {physicalAttrs.map((attr) => {
                      const val = displayAttrs[attr.key] || 10;
                      const baseVal = player.attributes[attr.key] || 10;
                      const delta = attrDeltas[attr.key] || 0;
                      return (
                        <div
                          key={attr.key}
                          className={`flex items-center justify-between py-1 px-2 rounded ${
                            delta > 0 ? 'bg-emerald-950/30 border border-emerald-800/40' : 'bg-slate-900/60'
                          }`}
                        >
                          <span className={delta > 0 ? 'text-slate-200 font-medium' : 'text-slate-400'}>
                            {attr.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {delta > 0 && (
                              <>
                                <span className="text-[10px] text-slate-500 font-mono">{baseVal}→</span>
                                <span className="text-[10px] font-bold text-emerald-400 font-mono">
                                  +{delta}
                                </span>
                              </>
                            )}
                            <span className={`w-7 text-center py-0.5 rounded text-xs ${getAttrBadge(val)}`}>
                              {val}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'roles' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">
                  FM Genie Scout tarzı rol puanlaması: Oyuncunun pozisyon aşinalığı ve{' '}
                  {viewMode === 'full_pa'
                    ? 'Tam Potansiyel (PA) tahmini özellikleri'
                    : viewMode === 'projected_peak'
                    ? 'Tahmini Zirve (Peak CA) özellikleri'
                    : 'mevcut özellikleri'}{' '}
                  hesaba katılarak hesaplanmıştır.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {displayRoles.map((r, i) => {
                  const baseRating = currentRoleMap[r.role] ?? r.rating;
                  const ratingGain = Number((r.rating - baseRating).toFixed(1));
                  return (
                    <div
                      key={r.role}
                      className={`p-3 rounded-xl border flex items-center justify-between ${
                        i === 0
                          ? 'bg-amber-950/30 border-amber-500/40 shadow-sm'
                          : 'bg-[#131926] border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-100">{r.role}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">
                            {r.pos}
                          </span>
                          {i === 0 && (
                            <span className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-amber-500 text-black">
                              En Uygun
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{r.name_tr}</div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {ratingGain > 0 && (
                              <span className="text-[10px] font-bold text-emerald-400 font-mono">
                                +{ratingGain}%
                              </span>
                            )}
                            <div className={`px-2 py-0.5 rounded text-xs border ${getRoleRatingBadge(r.rating)}`}>
                              %{r.rating}
                            </div>
                          </div>
                          <div className="text-[9px] text-slate-500 mt-0.5">
                            {ratingGain > 0
                              ? `Mevcut: %${baseRating} → %${r.rating}`
                              : `Ham: %${r.raw_rating} (x${r.pos_multiplier})`}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'hidden' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Hidden Attributes Box */}
              <div className="bg-[#131926] border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Activity className="w-4 h-4 text-purple-400" />
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Gizli Nitelikler (Hidden Attributes)
                  </h4>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between p-2 rounded bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Tutarlılık (Consistency)</div>
                      <div className="text-[10px] text-slate-500">Maçtan maça form istikrarını belirler</div>
                    </div>
                    <span className={`w-8 text-center py-1 rounded text-xs ${getAttrBadge(player.hidden.consistency)}`}>
                      {player.hidden.consistency}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2 rounded bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Önemli Maçlar (Important Matches)</div>
                      <div className="text-[10px] text-slate-500">Derbi ve finallerdeki performans artışı</div>
                    </div>
                    <span className={`w-8 text-center py-1 rounded text-xs ${getAttrBadge(player.hidden.important_matches)}`}>
                      {player.hidden.important_matches}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2 rounded bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Sakatlık Eğilimi (Injury Proneness)</div>
                      <div className="text-[10px] text-slate-500">Düşük olması istenir (1 = Demir adam, 20 = Cam)</div>
                    </div>
                    <span className={`w-8 text-center py-1 rounded text-xs font-bold ${
                      player.hidden.injury_proneness >= 14 ? 'bg-rose-950 text-rose-400 border border-rose-700' :
                      player.hidden.injury_proneness <= 7 ? 'bg-emerald-950 text-emerald-400 border border-emerald-700' :
                      'bg-slate-900 text-slate-300'
                    }`}>
                      {player.hidden.injury_proneness}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2 rounded bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Çirkeflik (Dirtiness)</div>
                      <div className="text-[10px] text-slate-500">Faul ve sarı/kırmızı kart alma eğilimi</div>
                    </div>
                    <span className="w-8 text-center py-1 rounded text-xs bg-slate-900 text-slate-300">
                      {player.hidden.dirtiness}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2 rounded bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Çok Yönlülük (Versatility)</div>
                      <div className="text-[10px] text-slate-500">Yeni mevkileri öğrenme hızı</div>
                    </div>
                    <span className={`w-8 text-center py-1 rounded text-xs ${getAttrBadge(player.hidden.versatility)}`}>
                      {player.hidden.versatility}
                    </span>
                  </div>
                </div>
              </div>

              {/* Personality Box */}
              <div className="bg-[#131926] border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Compass className="w-4 h-4 text-cyan-400" />
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Kişilik ve Karakter Yapısı
                  </h4>
                </div>

                <div className="p-3 rounded-lg bg-cyan-950/30 border border-cyan-800/40 text-xs">
                  <span className="text-slate-400">Resmi FM Karakteri: </span>
                  <strong className="text-cyan-300">{player.personality_title}</strong>
                </div>

                <div className="space-y-2 text-xs">
                  {([
                    ['professionalism', 'Profesyonellik (Professionalism)'],
                    ['ambition', 'Hırs (Ambition)'],
                    ['pressure', 'Baskıya Dayanıklılık (Pressure)'],
                    ['loyalty', 'Sadakat (Loyalty)'],
                    ['temperament', 'Sakinlik / Mizaç (Temperament)'],
                    ['sportsmanship', 'Sportmenlik (Sportsmanship)'],
                    ['adaptability', 'Uyum (Adaptability)'],
                    ['controversy', 'Polemik / Tartışma (Controversy)'],
                  ] as const).map(([key, label]) => {
                    const val = player.personality[key] ?? 10;
                    return (
                      <div key={key} className="flex items-center justify-between py-1 px-2 rounded bg-slate-900/60">
                        <span className="text-slate-400">{label}</span>
                        <span className={`w-7 text-center py-0.5 rounded text-xs ${getAttrBadge(val)}`}>
                          {val}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
