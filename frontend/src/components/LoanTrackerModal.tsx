import React, { useState, useEffect, useCallback } from 'react';
import {
  TrackedEditorLoan,
  NativeClubLoan,
  ManagedClubInfo,
  SaveEditMode,
} from '../types/scout';
import {
  ArrowLeftRight,
  RotateCcw,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Calendar,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';

interface LoanTrackerModalProps {
  onClose: () => void;
  onLoansChanged: () => void;
}

export const LoanTrackerModal: React.FC<LoanTrackerModalProps> = ({
  onClose,
  onLoansChanged,
}) => {
  const [managedClub, setManagedClub] = useState<ManagedClubInfo | null>(null);
  const [trackedLoans, setTrackedLoans] = useState<TrackedEditorLoan[]>([]);
  const [nativeLoans, setNativeLoans] = useState<NativeClubLoan[]>([]);
  const [repairableUids, setRepairableUids] = useState<number[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyUid, setBusyUid] = useState<number | 'all' | 'repair_all' | null>(null);
  const [saveMode, setSaveMode] = useState<SaveEditMode>('edited_copy');
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    details?: string[];
  } | null>(null);

  const loadLoans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/editor/loans');
      if (res.ok) {
        const data = await res.json();
        setManagedClub(data.managed_club || null);
        setTrackedLoans(data.tracked_editor_loans || []);
        setNativeLoans(data.native_club_loans || []);
        setRepairableUids(data.repairable_uids || []);
      }
    } catch (e) {
      console.error('Loans load error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLoans();
  }, [loadLoans]);

  const handleRecall = async (playerUids: number[], busyKey: number | 'all', instant: boolean = true) => {
    if (playerUids.length === 0) return;
    setBusyUid(busyKey);
    setFeedback(null);
    try {
      const res = await fetch('/api/editor/loans/recall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player_uids: playerUids,
          instant,
          save_mode: saveMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Geri çağırma işlemi başarısız.');
      }
      if (data.loans) {
        setTrackedLoans(data.loans.tracked_editor_loans || []);
        setNativeLoans(data.loans.native_club_loans || []);
        setRepairableUids(data.loans.repairable_uids || []);
      } else {
        await loadLoans();
      }
      setFeedback({
        ok: true,
        message: data.changed
          ? `İşlem tamamlandı (${data.output_file_name} • ${data.elapsed_seconds} sn)`
          : 'Takip kaydı güncellendi.',
        details: data.applied_changes || [],
      });
      onLoansChanged();
    } catch (err: any) {
      setFeedback({
        ok: false,
        message: err?.message || 'Hata oluştu.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleSquadRepair = async (playerUids: number[], busyKey: number | 'repair_all') => {
    if (playerUids.length === 0) return;
    setBusyUid(busyKey);
    setFeedback(null);
    try {
      const res = await fetch('/api/editor/squad-repair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player_uids: playerUids,
          save_mode: saveMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Kadro dizisi onarılamadı.');
      }
      if (data.loans) {
        setTrackedLoans(data.loans.tracked_editor_loans || []);
        setNativeLoans(data.loans.native_club_loans || []);
        setRepairableUids(data.loans.repairable_uids || []);
      } else {
        await loadLoans();
      }
      setFeedback({
        ok: true,
        message: data.changed
          ? `Kadro dizisi onarıldı (${data.output_file_name} • ${data.elapsed_seconds} sn)`
          : 'Seçili oyuncular zaten kulüp kadro dizisinde yer alıyor.',
        details: data.applied_changes || [],
      });
      onLoansChanged();
    } catch (err: any) {
      setFeedback({
        ok: false,
        message: err?.message || 'Kadro onarımı sırasında hata oluştu.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleUntrack = async (uid: number) => {
    try {
      const res = await fetch(`/api/editor/loans/${uid}`, { method: 'DELETE' });
      if (res.ok) {
        const data = await res.json();
        if (data.loans) {
          setTrackedLoans(data.loans.tracked_editor_loans || []);
        }
        onLoansChanged();
      }
    } catch (e) {
      console.error('Untrack error:', e);
    }
  };

  const awayTrackedUids = trackedLoans.filter((l) => l.is_still_away).map((l) => l.player_uid);

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 select-none">
      <div className="bg-[#0f1420] border border-slate-700 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#131928] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-950 border border-sky-700/70 flex items-center justify-center text-sky-400">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base text-white">
                Kiralık Oyuncu Merkezi & Gelişim Takibi
              </h3>
              <p className="text-[11px] text-slate-400">
                {managedClub
                  ? `${managedClub.club_name} için editörle gönderilen gelişim kiralamalarını tek tıkla geri çağırın veya resmi kiralıkları yönetin.`
                  : 'Editör ile kiralık gönderdiğiniz oyuncuları ve gelişimlerini takip edip tek tıkla geri çağırın.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700 flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Save Mode Strip */}
        <div className="px-6 py-3 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-semibold">Kayıt Modu:</span>
            <button
              type="button"
              onClick={() => setSaveMode('edited_copy')}
              className={`px-3 py-1 rounded-lg border text-[11px] font-bold transition ${
                saveMode === 'edited_copy'
                  ? 'bg-cyan-950/70 border-cyan-500 text-cyan-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Güvenli Kopya (... (Edited).fm)
            </button>
            <button
              type="button"
              onClick={() => setSaveMode('overwrite_backup')}
              className={`px-3 py-1 rounded-lg border text-[11px] font-bold transition ${
                saveMode === 'overwrite_backup'
                  ? 'bg-amber-950/70 border-amber-500 text-amber-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Yedek Al & Üzerine Yaz (.bak)
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {repairableUids.length > 0 && (
              <button
                type="button"
                disabled={busyUid !== null}
                onClick={() => handleSquadRepair(repairableUids, 'repair_all')}
                className="h-8 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow-md transition"
              >
                {busyUid === 'repair_all' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wrench className="w-3.5 h-3.5" />
                )}
                <span>Kadroda Görünmeyenleri Onar ({repairableUids.length})</span>
              </button>
            )}

            {awayTrackedUids.length > 0 && (
              <button
                type="button"
                disabled={busyUid !== null}
                onClick={() => handleRecall(awayTrackedUids, 'all')}
                className="h-8 px-4 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 disabled:opacity-50 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow-md transition"
              >
                {busyUid === 'all' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Tümünü Geri Çağır ({awayTrackedUids.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border ${
                feedback.ok
                  ? 'bg-emerald-950/50 border-emerald-700 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-700 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {feedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
              {feedback.details && feedback.details.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {feedback.details.map((d, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded bg-emerald-900/60 border border-emerald-700/60 text-[11px] font-mono"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-slate-400">
              <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
              <span>Kiralık listesi yükleniyor...</span>
            </div>
          ) : (
            <>
              {/* Tracked Editor Development Loans */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Editör İle Kiralık Gönderilenler ({trackedLoans.length})</span>
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Hedef kulüpte "Yıldız Oyuncu" statüsüyle oynarlar; sezon sonu buradan tek tıkla dönerler
                  </span>
                </div>

                {trackedLoans.length === 0 ? (
                  <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 text-slate-400 text-center">
                    Henüz editör üzerinden kiralık gönderdiğiniz bir oyuncu yok. Herhangi bir oyuncunun detayından{' '}
                    <strong className="text-cyan-300">Düzenle → Transfer &amp; Kiralık Gönder</strong> sekmesini kullanabilirsiniz.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {trackedLoans.map((item) => (
                      <div
                        key={item.player_uid}
                        className="p-3.5 rounded-xl bg-[#131926] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-white">{item.player_name}</span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              ({item.age} Yaş • PA {item.pa})
                            </span>
                            {item.ca_gain !== 0 && (
                              <span
                                className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold flex items-center gap-1 ${
                                  item.ca_gain > 0
                                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                                    : 'bg-rose-950 text-rose-300 border border-rose-700/60'
                                }`}
                              >
                                <TrendingUp className="w-3 h-3" />
                                {item.initial_ca} → {item.current_ca} ({item.ca_gain > 0 ? `+${item.ca_gain}` : item.ca_gain} CA)
                              </span>
                            )}
                            {item.ca_gain === 0 && (
                              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[10px] text-slate-300">
                                CA: {item.current_ca}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-300 flex items-center gap-2 flex-wrap">
                            <span>
                              Asıl Kulüp: <strong className="text-cyan-300">{item.origin_club_name}</strong>
                            </span>
                            <span>→</span>
                            <span>
                              Şu Anki Kulüp: <strong className="text-amber-300">{item.current_club_name}</strong>
                            </span>
                            {item.planned_return_date && (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <Calendar className="w-3 h-3" />
                                Hedef Dönüş: {item.planned_return_date}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          {item.is_still_away ? (
                            <>
                              {item.needs_squad_repair && (
                                <button
                                  type="button"
                                  disabled={busyUid !== null}
                                  onClick={() => handleSquadRepair([item.player_uid], item.player_uid)}
                                  title="Ana kulübün kadro dizisine geri bağlar"
                                  className="h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1 transition"
                                >
                                  <Wrench className="w-3.5 h-3.5" />
                                  <span>Ana Kadro Bağını Onar</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyUid !== null}
                                onClick={() => handleRecall([item.player_uid], item.player_uid)}
                                className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition"
                              >
                                {busyUid === item.player_uid ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <RotateCcw className="w-3.5 h-3.5" />
                                )}
                                <span>Kulübüme Geri Çağır</span>
                              </button>
                            </>
                          ) : item.needs_squad_repair ? (
                            <>
                              <span className="px-2 py-1 rounded-lg bg-amber-950/70 border border-amber-700/60 text-amber-300 font-semibold text-[11px]">
                                Kadro Dizisinde Eksik
                              </span>
                              <button
                                type="button"
                                disabled={busyUid !== null}
                                onClick={() => handleSquadRepair([item.player_uid], item.player_uid)}
                                className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 transition"
                              >
                                {busyUid === item.player_uid ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Wrench className="w-3.5 h-3.5" />
                                )}
                                <span>Kadroya Geri Ekle</span>
                              </button>
                            </>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-700/50 text-emerald-300 font-semibold text-[11px]">
                              Kulübe Dönmüş
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={busyUid !== null}
                            onClick={() => handleUntrack(item.player_uid)}
                            title="Sadece takip listesinden kaldır"
                            className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 border border-slate-800 flex items-center justify-center transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Native In-Game Loans for Managed Club */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>
                    Oyun İçi Resmi Kiralıklar{' '}
                    {managedClub ? `(${managedClub.club_name} • ${nativeLoans.length})` : `(${nativeLoans.length})`}
                  </span>
                </h4>

                {nativeLoans.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 text-slate-400 text-center">
                    Kulübünüzle ilgili aktif resmi oyun içi kiralık sözleşmesi bulunamadı.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {nativeLoans.map((nl) => (
                      <div
                        key={nl.player_uid}
                        className="p-3 rounded-xl bg-[#131926] border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                                nl.direction === 'out'
                                  ? 'bg-amber-950 text-amber-300 border-amber-700/60'
                                  : 'bg-sky-950 text-sky-300 border-sky-700/60'
                              }`}
                            >
                              {nl.direction === 'out' ? 'GİDEN' : 'GELEN'}
                            </span>
                            <span className="font-bold text-slate-100 truncate">{nl.player_name}</span>
                            <span className="text-[10px] font-mono text-slate-400">
                              CA {nl.ca} / PA {nl.pa}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 truncate">
                            {nl.parent_club_name} → {nl.current_club_name}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            Bitiş: {nl.loan_end || 'Bilinmiyor'} • €{(nl.wage || 0).toLocaleString()}/hf
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busyUid !== null}
                            onClick={() => handleRecall([nl.player_uid], nl.player_uid, true)}
                            title={
                              nl.direction === 'out'
                                ? 'Kiralığı sonlandırıp oyuncuyu anında ana kulübüne döndürür'
                                : 'Kiralamayı sonlandırıp oyuncuyu ana kulübüne gönderir'
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] shrink-0 transition"
                          >
                            {busyUid === nl.player_uid ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : nl.direction === 'out' ? (
                              'Anında Geri Çağır'
                            ) : (
                              'Kiralamayı Bitir'
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busyUid !== null}
                            onClick={() => handleRecall([nl.player_uid], nl.player_uid, false)}
                            title="Kiralık bitiş tarihini oyun tarihinin 1 gün sonrasına çeker"
                            className="px-2.5 py-1.5 rounded-lg bg-sky-950/70 hover:bg-sky-600 text-sky-300 hover:text-white border border-sky-700/60 font-bold text-[11px] shrink-0 transition"
                          >
                            1 Güne Çek
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
