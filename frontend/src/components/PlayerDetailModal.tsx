import React, { useState, useEffect } from 'react';
import { PlayerDetail, ProjectionViewMode, ManagedClubInfo } from '../types/scout';
import { RadarChart } from './RadarChart';
import { PitchMap } from './PitchMap';
import { PlayerEditorPanel } from './PlayerEditorPanel';
import { Modal } from './Modal';
import {
  X, Star, ShieldAlert, Award, TrendingUp, Sparkles, CheckCircle2,
  DollarSign, Activity, Compass, Footprints, Flame, Zap, Pencil, HeartPulse,
  ArrowLeftRight
} from 'lucide-react';

interface PlayerDetailModalProps {
  defaultLoanEnd: string;
  player: PlayerDetail | null;
  managedClub?: ManagedClubInfo | null;
  initialViewMode?: ProjectionViewMode;
  initialOpenEditor?: boolean;
  onClose: () => void;
  isShortlisted: boolean;
  onToggleShortlist: () => void;
  onPlayerUpdated?: (updatedPlayer: PlayerDetail) => void;
}

export const PlayerDetailModal: React.FC<PlayerDetailModalProps> = ({
  player,
  defaultLoanEnd,
  managedClub = null,
  initialViewMode = 'current',
  initialOpenEditor = false,
  onClose,
  isShortlisted,
  onToggleShortlist,
  onPlayerUpdated
}) => {
  const [activeTab, setActiveTab] = useState<'attributes' | 'roles' | 'hidden' | 'editor'>(
    initialOpenEditor ? 'editor' : 'attributes'
  );
  const [viewMode, setViewMode] = useState<ProjectionViewMode>(initialViewMode);

  useEffect(() => {
    if (initialOpenEditor) {
      setActiveTab('editor');
    }
  }, [initialOpenEditor, player?.uid]);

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
    <Modal
      onClose={onClose}
      closeOnBackdrop={activeTab !== 'editor'}
      panelClassName="max-w-5xl bg-slate-900 border border-slate-700/80 select-none"
    >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-850 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-lg border-2 border-cyan-300 flex items-center justify-center text-cyan-300 font-display font-bold text-2xl">
              {player.name.charAt(0)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-bold leading-none text-white truncate">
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

              <div className="flex items-center gap-2.5 flex-wrap text-xs text-slate-300 mt-1">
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
                {player.condition !== undefined && (
                  <span className="px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-800/50 font-mono text-[11px]">
                    Kondisyon: %{player.condition}
                  </span>
                )}
                {player.match_sharpness !== undefined && (
                  <span className="px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-800/50 font-mono text-[11px]">
                    Keskinlik: %{player.match_sharpness}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab(activeTab === 'editor' ? 'attributes' : 'editor')}
              className={`h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 border whitespace-nowrap transition ${
                activeTab === 'editor'
                  ? 'bg-cyan-400 text-slate-950 border-cyan-400 shadow-md'
                  : 'bg-cyan-950/70 hover:bg-cyan-900/70 text-cyan-300 border-cyan-700/70'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{activeTab === 'editor' ? 'Editörü Kapat' : 'Düzenle'}</span>
            </button>
            <button
              onClick={onClose}
              title="Kapat (Esc)"
              className="w-8 h-8 rounded-lg bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700 flex items-center justify-center transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Active Injury Alert Strip */}
        {player.is_injured && player.active_injury && (
          <div
            className={`px-5 py-2 border-b flex items-center justify-between text-xs shrink-0 ${
              player.active_injury.days_remaining_max <= 1
                ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
                : 'bg-rose-950/50 border-rose-700/60 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <HeartPulse
                className={`w-4 h-4 shrink-0 ${
                  player.active_injury.days_remaining_max <= 1 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              />
              <span>
                <strong>Aktif Sakatlık: {player.active_injury.type_name}</strong> — Tahmini iyileşme süresi:{' '}
                <strong>
                  {player.active_injury.days_remaining_min}–{player.active_injury.days_remaining_max} gün
                </strong>
                {player.active_injury.return_max ? ` (Dönüş: ${player.active_injury.return_max})` : ''}
              </span>
            </div>
            {activeTab !== 'editor' && player.active_injury.days_remaining_max > 1 && (
              <button
                onClick={() => setActiveTab('editor')}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] shrink-0 transition"
              >
                Editörde iyileştir
              </button>
            )}
          </div>
        )}

        {/* Active On-Loan Alert Strip */}
        {player.on_loan && player.loan_info && (
          <div className="px-5 py-2 border-b bg-sky-950/45 border-sky-700/60 text-sky-200 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                <strong>Kiralık Oyuncu:</strong> Ana kulübü{' '}
                <strong>{player.loan_info.parent_club_name || 'Bilinmiyor'}</strong>
                {` • Kiralık bitiş: `}
                <strong>{player.loan_info.loan_end || 'Sezon sonu'}</strong>
              </span>
            </div>
            {activeTab !== 'editor' && (
              <button
                onClick={() => setActiveTab('editor')}
                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] shrink-0 transition"
              >
                Editörde Yönet
              </button>
            )}
          </div>
        )}

        {/* Top Ability & Projection Bar (Clickable Cards to Switch View Mode) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-5 py-3.5 bg-slate-900 border-b border-slate-800/80 text-xs shrink-0">
          {/* Current CA */}
          <div
            onClick={() => setViewMode('current')}
            title="Mevcut özellikleri görmek için tıklayın"
            className={`rounded-xl p-3 flex flex-col justify-between cursor-pointer transition-all border ${
              viewMode === 'current'
                ? 'bg-indigo-950/50 border-indigo-500 shadow-lg ring-1 ring-indigo-500/50'
                : 'bg-slate-900/90 border-slate-800 hover:border-indigo-500/50'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-slate-200 truncate">Mevcut yetenek (CA)</span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-300 border border-indigo-500/40 shrink-0">
                {viewMode === 'current' ? 'Aktif' : 'Mevcut'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-1.5 font-mono tabular-nums">
              <span className="text-3xl font-bold text-indigo-300 leading-none">{player.ca}</span>
              <span className="text-slate-500 text-[11px]">/ 200</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2.5">
              <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${(player.ca / 200) * 100}%` }} />
            </div>
          </div>

          {/* Potential PA (Click to view Full Potential attributes) */}
          <div
            onClick={() => setViewMode(viewMode === 'full_pa' ? 'current' : 'full_pa')}
            title="Oyuncunun 100% Tam Potansiyel (PA) özellik tahminini görmek için tıklayın"
            className={`rounded-xl p-3 flex flex-col justify-between cursor-pointer transition-all border ${
              viewMode === 'full_pa'
                ? 'bg-amber-950/50 border-amber-500 shadow-lg ring-1 ring-amber-500/50'
                : 'bg-slate-900/90 border-slate-800 hover:border-amber-600/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-amber-300 truncate">Potansiyel (PA)</span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                {viewMode === 'full_pa' ? 'Aktif' : 'Tahmin'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-1.5 font-mono tabular-nums">
              <span className="text-3xl font-bold text-amber-400 leading-none">{player.pa}</span>
              <span className="text-slate-500 text-[11px]">/ 200</span>
              {player.ca_pa_gap > 0 && (
                <span className="text-xs font-bold text-emerald-400 ml-0.5">+{player.ca_pa_gap}</span>
              )}
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2.5">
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
                ? 'bg-emerald-950/50 border-emerald-500 shadow-lg ring-1 ring-emerald-500/50'
                : 'bg-slate-900/90 border-slate-800 hover:border-emerald-600/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-emerald-300 truncate">Zirve projeksiyonu</span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono tabular-nums shrink-0">
                {viewMode === 'projected_peak' ? 'Aktif' : `%${player.projected.growth_efficiency} Verim`}
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1.5 font-mono tabular-nums">
              <span className="text-3xl font-bold text-emerald-300 leading-none">{player.projected.projected_ca}</span>
              <span className="text-slate-400 font-sans font-medium text-[11px]">Hedef Yaş: {player.projected.peak_age}</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-2 truncate">
              {player.projected.reaches_full_pa ? (
                <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 shrink-0" /> Tavan PA seviyesine ulaşır
                </span>
              ) : (
                <span>Tahmini gelişim: <strong className="text-emerald-300 font-mono">+{player.projected.projected_gain} CA</strong></span>
              )}
            </div>
          </div>

          {/* Transfer & Contract */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-slate-400">Piyasa Değeri & Maaş</span>
            <div className="mt-1">
              <div className="text-base font-bold text-slate-100 font-mono tabular-nums leading-tight">
                {player.transfer_value_display}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums truncate">
                Maaş: {player.wage ? `€${player.wage.toLocaleString()}/hf` : 'Bilinmiyor'} • {player.contract_end}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-400 font-mono tabular-nums">
              <Footprints className="w-3 h-3 text-cyan-400 shrink-0" />
              <span>Sol: {player.left_foot}/20</span>
              <span>•</span>
              <span>Sağ: {player.right_foot}/20</span>
            </div>
          </div>
        </div>

        {/* Tab Navigation + Projection Mode Switcher */}
        <div className="flex items-end justify-between gap-3 px-5 pt-2.5 pb-0 bg-slate-900 border-b border-slate-800/80 text-xs shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setActiveTab('attributes')}
              className={`pb-2.5 px-3 font-semibold border-b-2 whitespace-nowrap transition ${
                activeTab === 'attributes'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Özellikler
            </button>
            <button
              onClick={() => setActiveTab('roles')}
              className={`pb-2.5 px-3 font-semibold border-b-2 whitespace-nowrap transition ${
                activeTab === 'roles'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Roller ({displayRoles.length})
            </button>
            <button
              onClick={() => setActiveTab('hidden')}
              className={`pb-2.5 px-3 font-semibold border-b-2 whitespace-nowrap transition ${
                activeTab === 'hidden'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Gizli & Kişilik
            </button>
            <button
              onClick={() => setActiveTab('editor')}
              className={`pb-2.5 px-3 font-bold border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${
                activeTab === 'editor'
                  ? 'border-emerald-400 text-emerald-300'
                  : 'border-transparent text-emerald-400/80 hover:text-emerald-300'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editör</span>
            </button>
          </div>

          {/* Quick View Mode Pill Switcher */}
          {activeTab !== 'editor' && (
            <div className="flex items-center gap-1.5 pb-2 shrink-0">
              <span className="hidden lg:inline text-[11px] text-slate-400 mr-1 whitespace-nowrap">Görünüm:</span>
              <button
                onClick={() => setViewMode('current')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap transition ${
                  viewMode === 'current'
                    ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                Mevcut ({player.ca})
              </button>
              <button
                onClick={() => setViewMode('projected_peak')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap transition ${
                  viewMode === 'projected_peak'
                    ? 'bg-emerald-600 text-white border-emerald-400 shadow-sm'
                    : 'bg-slate-900 text-emerald-300 border-emerald-900/60 hover:bg-emerald-950/50'
                }`}
              >
                Zirve ({player.projected.projected_ca})
              </button>
              <button
                onClick={() => setViewMode('full_pa')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap transition ${
                  viewMode === 'full_pa'
                    ? 'bg-amber-500 text-black border-amber-300 shadow-sm font-bold'
                    : 'bg-slate-900 text-amber-300 border-amber-900/60 hover:bg-amber-950/50'
                }`}
              >
                Tam PA ({player.pa})
              </button>
            </div>
          )}
        </div>

        {/* Active Projection Summary Banner */}
        {activeTab !== 'editor' && viewMode !== 'current' && activeProjection && (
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
        <div className="flex-1 min-h-0 overflow-y-auto p-5 bg-slate-950">
          {activeTab === 'attributes' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Radar Chart & Pitch Map */}
              <div className="lg:col-span-5 flex flex-col gap-6 items-center">
                {/* Radar Hexagon */}
                <div className="w-full bg-slate-850 border border-slate-800 rounded-xl p-4 flex flex-col items-center">
                  <div className="flex items-center justify-between w-full mb-2">
                    <h4 className="text-xs font-bold text-slate-300">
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
                <div className="w-full bg-slate-850 border border-slate-800 rounded-xl p-4 flex flex-col items-center">
                  <h4 className="text-xs font-bold text-slate-300 mb-2">
                    Mevki Yetkinlikleri (Pitch)
                  </h4>
                  <PitchMap positions={player.positions} />
                </div>
              </div>

              {/* Right Column: 36 Grouped Attributes */}
              <div className="lg:col-span-7 space-y-4">
                {/* Technical / Goalkeeping */}
                <div className="bg-slate-850 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-slate-200 mb-3">
                    {isGoalkeeper ? 'Kalecilik Özellikleri' : 'Teknik Özellikler'}
                  </h4>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                    {(isGoalkeeper ? gkAttrs : technicalAttrs).map((attr) => {
                      const val = displayAttrs[attr.key] || 10;
                      const baseVal = player.attributes[attr.key] || 10;
                      const delta = attrDeltas[attr.key] || 0;
                      return (
                        <div
                          key={attr.key}
                          className={`h-8 flex items-center justify-between px-2.5 rounded-lg ${
                            delta > 0 ? 'bg-emerald-950/30 border border-emerald-800/40' : 'bg-slate-900/60'
                          }`}
                        >
                          <span className={`truncate mr-2 ${delta > 0 ? 'text-slate-200 font-medium' : 'text-slate-400'}`}>
                            {attr.label}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                            {delta > 0 && (
                              <>
                                <span className="text-[10px] text-slate-500">{baseVal}→</span>
                                <span className="text-[10px] font-bold text-emerald-400">
                                  +{delta}
                                </span>
                              </>
                            )}
                            <span className={`w-7 h-6 inline-flex items-center justify-center rounded text-xs ${getAttrBadge(val)}`}>
                              {val}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Mental */}
                <div className="bg-slate-850 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-slate-200 mb-3">
                    Zihinsel Özellikler
                  </h4>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                    {mentalAttrs.map((attr) => {
                      const val = displayAttrs[attr.key] || 10;
                      const baseVal = player.attributes[attr.key] || 10;
                      const delta = attrDeltas[attr.key] || 0;
                      return (
                        <div
                          key={attr.key}
                          className={`h-8 flex items-center justify-between px-2.5 rounded-lg ${
                            delta > 0 ? 'bg-emerald-950/30 border border-emerald-800/40' : 'bg-slate-900/60'
                          }`}
                        >
                          <span className={`truncate mr-2 ${delta > 0 ? 'text-slate-200 font-medium' : 'text-slate-400'}`}>
                            {attr.label}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                            {delta > 0 && (
                              <>
                                <span className="text-[10px] text-slate-500">{baseVal}→</span>
                                <span className="text-[10px] font-bold text-emerald-400">
                                  +{delta}
                                </span>
                              </>
                            )}
                            <span className={`w-7 h-6 inline-flex items-center justify-center rounded text-xs ${getAttrBadge(val)}`}>
                              {val}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Physical */}
                <div className="bg-slate-850 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-slate-200 mb-3">
                    Fiziksel Özellikler
                  </h4>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                    {physicalAttrs.map((attr) => {
                      const val = displayAttrs[attr.key] || 10;
                      const baseVal = player.attributes[attr.key] || 10;
                      const delta = attrDeltas[attr.key] || 0;
                      return (
                        <div
                          key={attr.key}
                          className={`h-8 flex items-center justify-between px-2.5 rounded-lg ${
                            delta > 0 ? 'bg-emerald-950/30 border border-emerald-800/40' : 'bg-slate-900/60'
                          }`}
                        >
                          <span className={`truncate mr-2 ${delta > 0 ? 'text-slate-200 font-medium' : 'text-slate-400'}`}>
                            {attr.label}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                            {delta > 0 && (
                              <>
                                <span className="text-[10px] text-slate-500">{baseVal}→</span>
                                <span className="text-[10px] font-bold text-emerald-400">
                                  +{delta}
                                </span>
                              </>
                            )}
                            <span className={`w-7 h-6 inline-flex items-center justify-center rounded text-xs ${getAttrBadge(val)}`}>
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
                          : 'bg-slate-850 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-100">{r.role}</span>
                          <span className="text-[10px] px-1.5 py-0.5 leading-none rounded bg-slate-800 text-slate-300 font-mono">
                            {r.pos}
                          </span>
                          {i === 0 && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 leading-none rounded bg-amber-500 text-black">
                              En Uygun
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1">{r.name_tr}</div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {ratingGain > 0 && (
                              <span className="text-[10px] font-bold text-emerald-400">
                                +{ratingGain}%
                              </span>
                            )}
                            <div className={`w-14 text-center py-0.5 rounded text-xs border ${getRoleRatingBadge(r.rating)}`}>
                              %{r.rating.toFixed(1)}
                            </div>
                          </div>
                          <div className="text-[9px] text-slate-500 mt-1">
                            {ratingGain > 0
                              ? `Mevcut: %${baseRating.toFixed(1)} → %${r.rating.toFixed(1)}`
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
              <div className="bg-slate-850 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Activity className="w-4 h-4 text-purple-400" />
                  <h4 className="text-xs font-bold text-slate-200">
                    Gizli Nitelikler (Hidden Attributes)
                  </h4>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Tutarlılık (Consistency)</div>
                      <div className="text-[10px] text-slate-500">Maçtan maça form istikrarını belirler</div>
                    </div>
                    <span className={`w-8 h-7 inline-flex items-center justify-center rounded text-xs font-mono tabular-nums shrink-0 ${getAttrBadge(player.hidden.consistency)}`}>
                      {player.hidden.consistency}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Önemli Maçlar (Important Matches)</div>
                      <div className="text-[10px] text-slate-500">Derbi ve finallerdeki performans artışı</div>
                    </div>
                    <span className={`w-8 h-7 inline-flex items-center justify-center rounded text-xs font-mono tabular-nums shrink-0 ${getAttrBadge(player.hidden.important_matches)}`}>
                      {player.hidden.important_matches}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Sakatlık Eğilimi (Injury Proneness)</div>
                      <div className="text-[10px] text-slate-500">Düşük olması istenir (1 = Demir adam, 20 = Cam)</div>
                    </div>
                    <span className={`w-8 h-7 inline-flex items-center justify-center rounded text-xs font-mono tabular-nums shrink-0 font-bold ${
                      player.hidden.injury_proneness >= 14 ? 'bg-rose-950 text-rose-400 border border-rose-700' :
                      player.hidden.injury_proneness <= 7 ? 'bg-emerald-950 text-emerald-400 border border-emerald-700' :
                      'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}>
                      {player.hidden.injury_proneness}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Çirkeflik (Dirtiness)</div>
                      <div className="text-[10px] text-slate-500">Faul ve sarı/kırmızı kart alma eğilimi</div>
                    </div>
                    <span className="w-8 h-7 inline-flex items-center justify-center rounded text-xs font-mono tabular-nums shrink-0 bg-slate-900 text-slate-300 border border-slate-800">
                      {player.hidden.dirtiness}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/60">
                    <div>
                      <div className="font-semibold text-slate-200">Çok Yönlülük (Versatility)</div>
                      <div className="text-[10px] text-slate-500">Yeni mevkileri öğrenme hızı</div>
                    </div>
                    <span className={`w-8 h-7 inline-flex items-center justify-center rounded text-xs font-mono tabular-nums shrink-0 ${getAttrBadge(player.hidden.versatility)}`}>
                      {player.hidden.versatility}
                    </span>
                  </div>
                </div>
              </div>

              {/* Personality Box */}
              <div className="bg-slate-850 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Compass className="w-4 h-4 text-cyan-400" />
                  <h4 className="text-xs font-bold text-slate-200">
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
                      <div key={key} className="h-8 flex items-center justify-between px-2.5 rounded-lg bg-slate-900/60">
                        <span className="text-slate-400 truncate mr-2">{label}</span>
                        <span className={`w-7 h-6 inline-flex items-center justify-center rounded text-xs font-mono tabular-nums shrink-0 ${getAttrBadge(val)}`}>
                          {val}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'editor' && (
            <PlayerEditorPanel
              key={player.uid}
              defaultLoanEnd={defaultLoanEnd}
              player={player}
              managedClub={managedClub}
              onPlayerUpdated={(updated) => {
                if (onPlayerUpdated) {
                  onPlayerUpdated(updated);
                }
              }}
            />
          )}
        </div>
    </Modal>
  );
};
