import React, { useState, useRef } from 'react';
import { SaveFile, AppStatus } from '../types/scout';
import {
  HardDrive,
  FolderOpen,
  UploadCloud,
  RefreshCw,
  CheckCircle2,
  Clock,
  Users,
  Shield,
  Calendar,
  FileSpreadsheet,
  Search,
  Sparkles,
  AlertCircle,
  ArrowRight
} from 'lucide-react';

interface SaveLoaderTabProps {
  status: AppStatus | null;
  saves: SaveFile[];
  isLoading: boolean;
  onSelectSave: (filePath: string, switchToScout?: boolean) => Promise<void>;
  onRefreshAll: () => Promise<void>;
  onSwitchToScout: () => void;
  onToggleAutoWatch: (enabled: boolean) => void;
}

export const SaveLoaderTab: React.FC<SaveLoaderTabProps> = ({
  status,
  saves,
  isLoading,
  onSelectSave,
  onRefreshAll,
  onSwitchToScout,
  onToggleAutoWatch,
}) => {
  const [filterGame, setFilterGame] = useState<'ALL' | 'FM27' | 'FM26'>('ALL');
  const [customPath, setCustomPath] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const saveInfo = status?.save_info;

  const filteredSaves = saves.filter((s) => {
    if (filterGame === 'ALL') return true;
    return s.game_version === filterGame;
  });

  // Native macOS Finder file dialog
  const handleBrowseFinderFile = async () => {
    setBusyAction('finder-file');
    setActionMessage({ type: 'info', text: 'macOS Finder dosya seçici açıldı, lütfen bir .fm kayıt dosyası seçin...' });
    try {
      const res = await fetch('/api/saves/browse-file', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionMessage({ type: 'success', text: data.message || 'Kayıt dosyası başarıyla yüklendi!' });
        await onRefreshAll();
      } else if (data.cancelled) {
        setActionMessage(null);
      } else {
        setActionMessage({ type: 'error', text: data.detail || data.message || 'Dosya yüklenemedi.' });
      }
    } catch (e: any) {
      setActionMessage({ type: 'error', text: `Hata: ${e?.message || 'Bağlantı hatası'}` });
    } finally {
      setBusyAction(null);
    }
  };

  // Native macOS Finder folder dialog
  const handleBrowseFinderFolder = async () => {
    setBusyAction('finder-folder');
    setActionMessage({ type: 'info', text: 'macOS Finder klasör seçici açıldı...' });
    try {
      const res = await fetch('/api/saves/browse-folder', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionMessage({ type: 'success', text: data.message || 'Klasör başarıyla eklendi!' });
        await onRefreshAll();
      } else if (data.cancelled) {
        setActionMessage(null);
      } else {
        setActionMessage({ type: 'error', text: data.detail || data.message || 'Klasör eklenemedi.' });
      }
    } catch (e: any) {
      setActionMessage({ type: 'error', text: `Hata: ${e?.message || 'Bağlantı hatası'}` });
    } finally {
      setBusyAction(null);
    }
  };

  // Upload via Drag & Drop or browser file input
  const handleUploadFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.fm')) {
      setActionMessage({ type: 'error', text: 'Lütfen geçerli bir Football Manager kayıt dosyası (.fm) seçin.' });
      return;
    }

    setBusyAction('upload');
    setActionMessage({
      type: 'info',
      text: `${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB) yükleniyor ve oyuncu veritabanı çözümleniyor...`,
    });

    try {
      const buf = await file.arrayBuffer();
      const res = await fetch(`/api/saves/upload?filename=${encodeURIComponent(file.name)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: buf,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionMessage({ type: 'success', text: `${file.name} başarıyla yüklendi (${data.info?.total_players?.toLocaleString()} oyuncu)!` });
        await onRefreshAll();
      } else {
        setActionMessage({ type: 'error', text: data.detail || 'Kayıt dosyası çözümlenemedi.' });
      }
    } catch (e: any) {
      setActionMessage({ type: 'error', text: `Yükleme hatası: ${e?.message || 'Bilinmeyen hata'}` });
    } finally {
      setBusyAction(null);
    }
  };

  // Load manually entered path
  const handleLoadCustomPath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPath.trim()) return;
    setBusyAction('custom-path');
    setActionMessage({ type: 'info', text: 'Belirtilen yol kontrol ediliyor ve yükleniyor...' });
    try {
      await onSelectSave(customPath.trim(), false);
      setActionMessage({ type: 'success', text: 'Kayıt dosyası başarıyla yüklendi!' });
      setCustomPath('');
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err?.message || 'Dosya yolu yüklenemedi.' });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0a0d14] p-6 select-none">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Status Banner / Notification */}
        {actionMessage && (
          <div
            className={`p-4 rounded-xl border flex items-center justify-between text-xs font-medium ${
              actionMessage.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-200'
                : actionMessage.type === 'error'
                ? 'bg-rose-950/60 border-rose-600/60 text-rose-200'
                : 'bg-cyan-950/60 border-cyan-600/60 text-cyan-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {actionMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : actionMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
              )}
              <span>{actionMessage.text}</span>
            </div>
            <button
              onClick={() => setActionMessage(null)}
              className="text-slate-400 hover:text-white ml-4 font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Active Save Overview Card */}
        <div className="bg-gradient-to-br from-[#121826] via-[#0f1420] to-[#0d111a] border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  {status?.save_loaded ? '● Aktif Veritabanı' : 'Yükleniyor...'}
                </span>
                {saveInfo?.game && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800/60">
                    {saveInfo.game} • Build {saveInfo.build}
                  </span>
                )}
              </div>
              <h2 className="text-xl font-black text-white tracking-wide pt-1">
                {saveInfo?.file_name || 'Henüz Kayıt Dosyası Yüklenmedi'}
              </h2>
              {saveInfo?.file_path && (
                <p className="text-[11px] text-slate-400 font-mono break-all">
                  {saveInfo.file_path}
                </p>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {saveInfo?.file_path && (
                <button
                  onClick={() => onSelectSave(saveInfo.file_path, false)}
                  disabled={isLoading || Boolean(busyAction)}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
                  <span>Şimdi Yeniden Oku</span>
                </button>
              )}
              <button
                onClick={onSwitchToScout}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 transition"
              >
                <span>Oyuncu Keşfine Geç</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-5">
            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Toplam Oyuncu</div>
                <div className="text-lg font-black text-white">
                  {status?.total_players ? status.total_players.toLocaleString() : '-'}
                </div>
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Toplam Kulüp</div>
                <div className="text-lg font-black text-white">
                  {saveInfo?.total_clubs ? saveInfo.total_clubs.toLocaleString() : '-'}
                </div>
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Oyun İçi Tarih</div>
                <div className="text-base font-black text-white font-mono">
                  {saveInfo?.game_date || '-'}
                </div>
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Okuma Süresi & İzleme</div>
                <div className="text-sm font-bold text-emerald-300">
                  {saveInfo?.loaded_in_seconds ? `${saveInfo.loaded_in_seconds} sn` : '-'} •{' '}
                  <button
                    onClick={() => onToggleAutoWatch(!status?.auto_watch)}
                    className="underline hover:text-white"
                  >
                    {status?.auto_watch ? 'Oto-İzleme Açık' : 'Oto-İzleme Kapalı'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Load New Save File Options (Finder / Drag & Drop / Path) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Native macOS Finder Picker & Custom Path */}
          <div className="lg:col-span-6 bg-[#0f1420] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-cyan-400" />
                <span>macOS Finder ile Kayıtlı Oyun Seç</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Bilgisayarınızdaki herhangi bir klasörde (Masaüstü, İndirilenler, Harici Disk vb.) bulunan{' '}
                <code className="text-cyan-300 bg-slate-900 px-1.5 py-0.5 rounded">.fm</code> kayıt dosyasını doğrudan
                macOS Finder penceresiyle seçip anında açabilirsiniz.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={handleBrowseFinderFile}
                disabled={isLoading || Boolean(busyAction)}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-lg shadow-cyan-600/20 transition disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Finder'dan .fm Dosyası Seç</span>
              </button>

              <button
                onClick={handleBrowseFinderFolder}
                disabled={isLoading || Boolean(busyAction)}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition disabled:opacity-50"
              >
                <FolderOpen className="w-4 h-4 text-amber-400" />
                <span>Kayıt Klasörü Ekle</span>
              </button>
            </div>

            {/* Direct Path Input */}
            <form onSubmit={handleLoadCustomPath} className="pt-2 border-t border-slate-800/80 space-y-1.5">
              <label className="block text-[11px] font-medium text-slate-400">
                veya Dosya / Klasör Yolunu Doğrudan Yapıştırın:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="/Users/.../KayıtAdı.fm"
                  value={customPath}
                  onChange={(e) => setCustomPath(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
                />
                <button
                  type="submit"
                  disabled={!customPath.trim() || isLoading || Boolean(busyAction)}
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition disabled:opacity-40"
                >
                  Yükle
                </button>
              </div>
            </form>
          </div>

          {/* Right: Drag & Drop Upload Box */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleUploadFile(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`lg:col-span-6 rounded-2xl border-2 border-dashed p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-cyan-400 bg-cyan-950/30'
                : 'border-slate-700/80 bg-[#0f1420]/90 hover:border-cyan-500/60 hover:bg-slate-900/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".fm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadFile(file);
              }}
            />
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-100">
              .fm Kayıt Dosyasını Buraya Sürükleyin ve Bırakın
            </h4>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              veya dosya seçiciyi açmak için bu alana tıklayın. Football Manager 2027 ve 2026 kayıt dosyaları (
              <code className="text-cyan-300">.fm</code>) desteklenir.
            </p>
            {busyAction === 'upload' && (
              <div className="mt-3 flex items-center gap-2 text-xs text-cyan-300 font-semibold">
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Dosya çözümleniyor, lütfen bekleyin...</span>
              </div>
            )}
          </div>
        </div>

        {/* Discovered Saves Table */}
        <div className="bg-[#0f1420] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">
                Bilgisayarınızda Bulunan Kayıtlı Oyunlar ({filteredSaves.length})
              </h3>
            </div>

            <div className="flex items-center gap-2">
              {(['ALL', 'FM27', 'FM26'] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setFilterGame(g)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                    filterGame === g
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {g === 'ALL' ? 'Tümü' : g}
                </button>
              ))}
              <button
                onClick={onRefreshAll}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition"
                title="Kayıt listesini yenile"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-800/60">
            {filteredSaves.length === 0 ? (
              <div className="p-12 text-center text-slate-500 space-y-2">
                <Sparkles className="w-8 h-8 mx-auto text-slate-600" />
                <p className="text-xs font-semibold text-slate-400">Bu filtreye uygun kayıt dosyası bulunamadı.</p>
              </div>
            ) : (
              filteredSaves.map((s) => {
                const isActive = s.is_active || s.file_path === saveInfo?.file_path;
                return (
                  <div
                    key={s.file_path}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                      isActive ? 'bg-cyan-950/20' : 'hover:bg-slate-900/50'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                            s.game_version === 'FM27'
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                              : s.game_version === 'FM26'
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          }`}
                        >
                          {s.game_version || 'FM'}
                        </span>
                        <span className="font-bold text-sm text-slate-100 truncate">
                          {s.file_name}
                        </span>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Şu An Yüklü
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono truncate" title={s.file_path}>
                        {s.file_path}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right text-xs">
                        <div className="font-bold text-slate-200 font-mono">{s.size_mb} MB</div>
                        <div className="text-[11px] text-slate-400">{s.modified_at}</div>
                      </div>

                      {isActive ? (
                        <button
                          onClick={onSwitchToScout}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-600/40 text-xs font-bold transition flex items-center gap-1.5"
                        >
                          <span>Oyuncuları Gör</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          onClick={() => onSelectSave(s.file_path, true)}
                          disabled={isLoading || Boolean(busyAction)}
                          className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-sm transition disabled:opacity-50"
                        >
                          Bu Kaydı Yükle
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

