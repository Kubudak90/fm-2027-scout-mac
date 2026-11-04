import React, { useState } from 'react';
import { SaveFile, AppStatus } from '../types/scout';
import { RefreshCw, Star, ShieldCheck, Cpu, HardDrive, CheckCircle2, AlertCircle, Search, FolderOpen } from 'lucide-react';

interface HeaderProps {
  status: AppStatus | null;
  saves: SaveFile[];
  activeMainTab: 'scout' | 'saves';
  onChangeMainTab: (tab: 'scout' | 'saves') => void;
  onSelectSave: (path: string) => void;
  onToggleAutoWatch: (enabled: boolean) => void;
  shortlistCount: number;
  showOnlyShortlist: boolean;
  onToggleShortlistOnly: () => void;
  isLoading: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  status,
  saves,
  activeMainTab,
  onChangeMainTab,
  onSelectSave,
  onToggleAutoWatch,
  shortlistCount,
  showOnlyShortlist,
  onToggleShortlistOnly,
  isLoading
}) => {
  const [showMemoryModal, setShowMemoryModal] = useState(false);

  const activeSave = saves.find(s => s.is_active) || saves[0];
  const mem = status?.memory_status;

  return (
    <header className="h-16 border-b border-slate-800 bg-[#0e121a]/95 backdrop-blur px-6 flex items-center justify-between shrink-0 select-none z-20">
      {/* Brand + Main Navigation Tabs */}
      <div className="flex items-center gap-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20 font-black text-lg">
            FM
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-base tracking-wide bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
                FM 2027 SCOUT MAC
              </h1>
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800/60">
                macOS v1.1
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {status?.total_players ? (
                <span>
                  Veritabanı: <strong className="text-slate-200">{status.total_players.toLocaleString()}</strong> Oyuncu
                  {status.save_info?.game_date ? ` • Tarih: ${status.save_info.game_date}` : ''} ({status.save_info?.loaded_in_seconds}s)
                </span>
              ) : (
                'Veritabanı çözümleniyor (~7 sn)...'
              )}
            </p>
          </div>
        </div>

        {/* Main Navigation Tabs */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 p-1 rounded-xl gap-1">
          <button
            onClick={() => onChangeMainTab('scout')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              activeMainTab === 'scout'
                ? 'bg-cyan-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Oyuncu Keşfi</span>
          </button>
          <button
            onClick={() => onChangeMainTab('saves')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              activeMainTab === 'saves'
                ? 'bg-cyan-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Kayıtlı Oyun Yükle</span>
          </button>
        </div>
      </div>

      {/* Middle Controls: Save file selector & Auto-watch */}
      <div className="flex items-center gap-3">
        {/* Save selector */}
        <div className="relative flex items-center bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs">
          <HardDrive className="w-3.5 h-3.5 text-cyan-400 mr-2 shrink-0" />
          <select
            value={activeSave?.file_path || ''}
            onChange={(e) => onSelectSave(e.target.value)}
            disabled={isLoading}
            className="bg-transparent text-slate-200 focus:outline-none cursor-pointer pr-4 font-medium"
          >
            {saves.map((s) => (
              <option key={s.file_path} value={s.file_path} className="bg-slate-900 text-slate-100">
                [{s.game_version || 'FM'}] {s.file_name} ({s.size_mb} MB - {s.modified_at})
              </option>
            ))}
          </select>
          {isLoading && <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin ml-2" />}
        </div>

        {/* Auto-Watch toggle */}
        <button
          onClick={() => onToggleAutoWatch(!status?.auto_watch)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
            status?.auto_watch
              ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60 hover:bg-emerald-900/40'
              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
          }`}
          title="Oyun içinde Cmd+S ile kaydettiğiniz anda scout uygulamasını otomatik yeniler"
        >
          <span className={`w-2 h-2 rounded-full ${status?.auto_watch ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
          <span>Otomatik İzleme</span>
        </button>

        {/* Memory status pill */}
        <button
          onClick={() => setShowMemoryModal(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs text-slate-400 hover:text-slate-200 hover:border-slate-700 transition"
        >
          <Cpu className="w-3.5 h-3.5 text-indigo-400" />
          <span>Bellek: {mem?.connected ? 'Bağlı' : (mem?.status === 'not_running' ? 'Oyun Kapalı' : 'Kayıt Modu')}</span>
        </button>
      </div>

      {/* Right Controls: Shortlist Toggle */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleShortlistOnly}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            showOnlyShortlist
              ? 'bg-amber-500 text-black border-amber-400 shadow-md shadow-amber-500/20'
              : 'bg-slate-900/90 text-amber-300 border-amber-900/50 hover:bg-amber-950/40'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${showOnlyShortlist ? 'fill-black' : 'fill-amber-400 text-amber-400'}`} />
          <span>İzleme Listesi ({shortlistCount})</span>
        </button>
      </div>

      {/* Memory Modal */}
      {showMemoryModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base flex items-center gap-2 text-white">
                <Cpu className="w-5 h-5 text-indigo-400" />
                macOS Bellek ve Veri Modu
              </h3>
              <button
                onClick={() => setShowMemoryModal(false)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-300">
              <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Kayıt Dosyası Okuyucu (Varsayılan & Tam Güvenli)</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Şu anki mod: FM 2027 kayıt dosyasını (.fm) doğrudan yerel diskten okur. macOS üzerinde root veya SIP yetkisine ihtiyaç duymaz. 26.000+ oyuncunun tüm gizli ve rol puanlarını anında çeker.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 space-y-2">
                <div className="flex items-center gap-2 text-indigo-400 font-semibold">
                  <AlertCircle className="w-4 h-4" />
                  <span>Canlı Bellek Enjeksiyonu (Mach task_for_pid)</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Durum: {mem?.message || 'Bilinmiyor'}
                </p>
                <p className="text-slate-400 text-[10px]">
                  İpucu: Canlı bellek okuma yerine "Otomatik İzleme" özelliğini açık tutmanız önerilir. Oyunda her Cmd+S bastığınızda veritabanı 2 saniye içinde otomatik güncellenir.
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowMemoryModal(false)}
              className="mt-5 w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium text-xs transition"
            >
              Tamam
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
