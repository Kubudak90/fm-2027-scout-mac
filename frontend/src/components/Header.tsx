import React, { useState, useEffect } from 'react';
import { SaveFile, AppStatus, EditableClubItem, ManagedClubInfo, SaveEditMode } from '../types/scout';
import { Modal, ModalHeader } from './Modal';
import { LoanTrackerModal } from './LoanTrackerModal';
import {
  RefreshCw,
  Star,
  Cpu,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  Search,
  FolderOpen,
  ChevronDown,
  Landmark,
  Save,
  ArrowLeftRight
} from 'lucide-react';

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
  onClubEdited?: () => void;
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
  onClubEdited,
  isLoading
}) => {
  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const [showFinanceModal, setShowFinanceModal] = useState(false);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [editableClubs, setEditableClubs] = useState<EditableClubItem[]>([]);
  const [managedClub, setManagedClub] = useState<ManagedClubInfo | null>(null);
  const [selectedClubUid, setSelectedClubUid] = useState<number | null>(null);
  const [targetBalance, setTargetBalance] = useState<number>(0);
  const [clubFilterText, setClubFilterText] = useState<string>('');
  const [saveMode, setSaveMode] = useState<SaveEditMode>('edited_copy');
  const [isSavingFinance, setIsSavingFinance] = useState(false);
  const [financeFeedback, setFinanceFeedback] = useState<{
    ok: boolean;
    message: string;
    details?: string[];
  } | null>(null);

  const activeSave = saves.find((s) => s.file_path === status?.save_info?.file_path);
  const mem = status?.memory_status;

  useEffect(() => {
    if (!showFinanceModal) return;
    setFinanceFeedback(null);
    fetch('/api/clubs/finances')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const mc: ManagedClubInfo | null = data.managed_club || null;
        const list: EditableClubItem[] = data.editable_clubs || [];
        setManagedClub(mc);
        setEditableClubs(list);

        if (mc && mc.balance_editable) {
          setSelectedClubUid(mc.club_uid);
          setTargetBalance(mc.balance ?? 0);
        } else if (list.length > 0) {
          setSelectedClubUid(list[0].club_uid);
          setTargetBalance(list[0].balance);
        } else {
          setSelectedClubUid(null);
        }
      })
      .catch(() => {});
  }, [showFinanceModal]);

  const handleSelectEditableClub = (cuid: number) => {
    setSelectedClubUid(cuid);
    const found = editableClubs.find((c) => c.club_uid === cuid);
    if (found) {
      setTargetBalance(found.balance);
    }
    setFinanceFeedback(null);
  };

  const handleSaveClubBalance = async () => {
    if (selectedClubUid === null) return;
    setIsSavingFinance(true);
    setFinanceFeedback(null);
    try {
      const res = await fetch(`/api/editor/club/${selectedClubUid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          balance: Math.round(targetBalance),
          save_mode: saveMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Kulüp bakiyesi kaydedilemedi.');
      }
      if (data.editable_clubs) {
        setEditableClubs(data.editable_clubs);
      }
      if (data.managed_club) {
        setManagedClub(data.managed_club);
      }
      setFinanceFeedback({
        ok: true,
        message: data.changed
          ? `Kaydedildi: ${data.output_file_name} (${data.elapsed_seconds} sn)`
          : 'Mevcut bakiye zaten bu değerde.',
        details: data.applied_changes || [],
      });
      if (data.changed && onClubEdited) {
        onClubEdited();
      }
    } catch (err: any) {
      setFinanceFeedback({
        ok: false,
        message: err?.message || 'Hata oluştu.',
      });
    } finally {
      setIsSavingFinance(false);
    }
  };

  const filteredEditableClubs = clubFilterText.trim()
    ? editableClubs.filter((c) =>
        c.club_name.toLowerCase().includes(clubFilterText.trim().toLowerCase())
      )
    : editableClubs;

  const currentSelectedClub = editableClubs.find((c) => c.club_uid === selectedClubUid);

  const iconBtn =
    'h-8 flex items-center justify-center gap-1.5 px-2.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition';
  const btnLabel = 'hidden xl:inline';

  return (
    <header className="h-14 border-b border-slate-800/90 bg-slate-900 px-4 flex items-center justify-between gap-3 shrink-0 select-none z-20">
      {/* Left: Brand + Main Navigation Tabs */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <svg viewBox="0 0 32 32" className="w-8 h-8 shrink-0" aria-hidden="true">
            <rect x="0.5" y="0.5" width="31" height="31" rx="5" className="fill-slate-850 stroke-slate-700" />
            <g className="stroke-cyan-300" strokeWidth="1.5" fill="none">
              <line x1="16" y1="1" x2="16" y2="31" />
              <circle cx="16" cy="16" r="7.5" />
            </g>
            <circle cx="16" cy="16" r="1.8" className="fill-cyan-300" />
          </svg>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <h1 className="font-display font-bold text-[17px] leading-none text-white whitespace-nowrap">
                FM 2027 Scout
              </h1>
              <span className="font-mono text-[11px] font-semibold text-slate-500">
                v1.3.3
              </span>
            </div>
            <p className="text-[11px] text-slate-400 whitespace-nowrap tabular-nums mt-0.5">
              {status?.total_players ? (
                <span>
                  <strong className="text-slate-200">{status.total_players.toLocaleString('tr-TR')}</strong> oyuncu
                  {status.save_info?.game_date ? ` • ${status.save_info.game_date}` : ''}
                </span>
              ) : (
                isLoading ? 'Veritabanı çözümleniyor...' : 'Kayıt yüklenmedi'
              )}
            </p>
          </div>
        </div>

        <div className="h-6 w-px bg-slate-800" />

        {/* Main Navigation Tabs */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 p-1 rounded-xl gap-1">
          {(
            [
              { id: 'scout', label: 'Oyuncu Keşfi', Icon: Search },
              { id: 'saves', label: 'Kayıtlar', Icon: FolderOpen },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => onChangeMainTab(id)}
              className={`h-7 flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                activeMainTab === id
                  ? 'bg-cyan-400 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
        {/* Save selector */}
        <div
          className="relative h-8 flex items-center bg-slate-900/90 border border-slate-700/80 hover:border-slate-600 rounded-lg pl-2.5 pr-7 text-xs transition min-w-[120px] max-w-[260px] flex-1"
          title={activeSave?.file_name || 'Kayıt seçin'}
        >
          <HardDrive className="w-3.5 h-3.5 text-cyan-400 mr-2 shrink-0" />
          <select
            value={activeSave?.file_path || ''}
            onChange={(e) => onSelectSave(e.target.value)}
            disabled={isLoading}
            className="w-full min-w-0 bg-transparent text-slate-200 focus:outline-none cursor-pointer font-medium truncate appearance-none"
          >
            <option value="" disabled>Kayıt seçin</option>
            {saves.map((s) => (
              <option key={s.file_path} value={s.file_path} className="bg-slate-900 text-slate-100">
                [{s.game_version || 'FM'}] {s.file_name} ({s.size_mb} MB)
              </option>
            ))}
          </select>
          {isLoading ? (
            <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin pointer-events-none absolute right-2" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 pointer-events-none absolute right-2" />
          )}
        </div>

        {/* Club Balance Editor Button */}
        {status?.save_loaded && (
          <button
            onClick={() => setShowFinanceModal(true)}
            className={`${iconBtn} bg-emerald-950/60 hover:bg-emerald-900/60 border-emerald-700/60 font-semibold text-emerald-300`}
            title="Kulüp Kasası: yönettiğiniz kulübün veya diğer kulüplerin kasa bakiyesini düzenleyin"
          >
            <Landmark className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className={btnLabel}>Kulüp Kasası</span>
          </button>
        )}

        {/* Loan Tracker Center Button */}
        {status?.save_loaded && (
          <button
            onClick={() => setShowLoanModal(true)}
            className={`${iconBtn} font-semibold ${
              (status.missing_squad_count ?? 0) > 0
                ? 'bg-amber-950/75 hover:bg-amber-900/70 border-amber-500/80 text-amber-200'
                : 'bg-sky-950/60 hover:bg-sky-900/60 border-sky-700/60 text-sky-300'
            }`}
            title={
              (status.missing_squad_count ?? 0) > 0
                ? `Kadro dizisinde eksik ${status.missing_squad_count} oyuncu algılandı! Kiralık Merkezini açıp tek tıkla onarabilirsiniz.`
                : 'Kiralık Merkezi: editörle gönderdiğiniz ve resmi kiralık oyuncuları takip edip geri çağırın'
            }
          >
            <ArrowLeftRight
              className={`w-3.5 h-3.5 shrink-0 ${
                (status.missing_squad_count ?? 0) > 0 ? 'text-amber-400' : 'text-sky-400'
              }`}
            />
            <span className={btnLabel}>Kiralık Merkezi</span>
            {(status.missing_squad_count ?? 0) > 0 ? (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono font-bold text-[10px] leading-none">
                !{status.missing_squad_count}
              </span>
            ) : (
              (status.tracked_loans_count ?? 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-sky-400 text-slate-950 font-mono font-bold text-[10px] leading-none">
                  {status.tracked_loans_count}
                </span>
              )
            )}
          </button>
        )}

        {/* Auto-Watch toggle */}
        <button
          onClick={() => onToggleAutoWatch(!status?.auto_watch)}
          className={`${iconBtn} ${
            status?.auto_watch
              ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60 hover:bg-emerald-900/40'
              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
          }`}
          title={`Oto-İzleme ${status?.auto_watch ? 'açık' : 'kapalı'}: oyunda kaydettiğiniz anda veriler otomatik yenilenir`}
        >
          <span className={`w-2 h-2 mx-[3px] rounded-full shrink-0 ${status?.auto_watch ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
          <span className={btnLabel}>Oto-İzleme</span>
        </button>

        {/* Memory status pill */}
        <button
          onClick={() => setShowMemoryModal(true)}
          className={`${iconBtn} bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700`}
          title="Veri modu ve bellek durumu"
        >
          <Cpu className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span className={btnLabel}>{mem?.connected ? 'Bellek: Bağlı' : 'Kayıt Modu'}</span>
        </button>

        {/* Shortlist Toggle */}
        <button
          onClick={onToggleShortlistOnly}
          className={`${iconBtn} font-semibold tabular-nums ${
            showOnlyShortlist
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md font-bold'
              : 'bg-slate-900/90 text-amber-300 border-amber-900/50 hover:bg-amber-950/40'
          }`}
          title="Sadece izleme listesindeki oyuncuları göster"
        >
          <Star className={`w-3.5 h-3.5 shrink-0 ${showOnlyShortlist ? 'fill-slate-950 text-slate-950' : 'fill-amber-400 text-amber-400'}`} />
          <span>İzleme ({shortlistCount})</span>
        </button>
      </div>

      {/* Club Finance Editor Modal */}
      {showFinanceModal && (
        <Modal onClose={() => setShowFinanceModal(false)} panelClassName="max-w-lg bg-slate-900 border border-slate-700">
          <ModalHeader
            icon={<Landmark className="w-4 h-4 text-emerald-400 shrink-0" />}
            title="Kulüp Kasası"
            onClose={() => setShowFinanceModal(false)}
          />
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
            {managedClub && (
              <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-700/50 flex items-center justify-between text-xs">
                <div>
                  <div className="text-[10px] text-indigo-300 font-bold">
                    Yönettiğiniz Kulüp {managedClub.manager_name ? `(${managedClub.manager_name})` : ''}
                  </div>
                  <div className="font-bold text-white text-sm mt-0.5">{managedClub.club_name}</div>
                </div>
                {managedClub.balance_editable && (
                  <button
                    onClick={() => handleSelectEditableClub(managedClub.club_uid)}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition"
                  >
                    Kulübümü Seç
                  </button>
                )}
              </div>
            )}

            {editableClubs.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
                Bu kayıt sürümünde (ör. FM26) doğrudan kulüp genel bakiye tablosu desteklenmiyor. Oyuncu özelliklerini, CA/PA ve sakatlıkları oyuncu kartından düzenleyebilirsiniz.
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Kulüp Ara / Seç ({editableClubs.length} aktif kulüp)
                  </label>
                  <input
                    type="text"
                    placeholder="Kulüp filtrele..."
                    value={clubFilterText}
                    onChange={(e) => setClubFilterText(e.target.value)}
                    className="w-full h-8 mb-1.5 bg-slate-900 border border-slate-800 rounded-lg px-3 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                  <select
                    value={selectedClubUid ?? ''}
                    onChange={(e) => handleSelectEditableClub(Number(e.target.value))}
                    className="w-full h-9 bg-slate-900 border border-slate-700 rounded-lg px-3 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    {filteredEditableClubs.map((c) => (
                      <option key={c.club_uid} value={c.club_uid}>
                        {c.club_name} — Mevcut: €{c.balance.toLocaleString()}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Yeni Genel Kasa Bakiyesi (€):</span>
                    {currentSelectedClub && (
                      <span className="text-[11px] text-slate-400 font-mono">
                        Mevcut: €{currentSelectedClub.balance.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step={1000000}
                    min={-500000000}
                    max={1999000000}
                    value={targetBalance}
                    onChange={(e) => setTargetBalance(Number(e.target.value))}
                    className="w-full h-10 bg-slate-950 border border-emerald-700/60 rounded-lg px-3 text-base font-bold font-mono text-emerald-300 focus:outline-none focus:border-emerald-400"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: '+€25M', fn: () => setTargetBalance((b) => Math.min(1999000000, b + 25_000_000)) },
                      { label: '+€100M', fn: () => setTargetBalance((b) => Math.min(1999000000, b + 100_000_000)) },
                      { label: '€250M Yap', fn: () => setTargetBalance(250_000_000) },
                      { label: '€500M Yap', fn: () => setTargetBalance(500_000_000) },
                      { label: '€1 Milyar Yap', fn: () => setTargetBalance(1_000_000_000) },
                    ].map((btn) => (
                      <button
                        key={btn.label}
                        type="button"
                        onClick={btn.fn}
                        className="px-2.5 py-1 rounded-lg bg-emerald-950/70 hover:bg-emerald-800/60 border border-emerald-800/70 text-emerald-300 font-semibold text-[11px] transition"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Save Mode */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSaveMode('edited_copy')}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      saveMode === 'edited_copy'
                        ? 'bg-cyan-950/50 border-cyan-500 text-cyan-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="font-bold text-xs">Güvenli Kopya (Önerilen)</div>
                    <div className="text-[10px] opacity-80 mt-0.5">"(Edited).fm" olarak ayrı kaydeder</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaveMode('overwrite_backup')}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      saveMode === 'overwrite_backup'
                        ? 'bg-amber-950/50 border-amber-500 text-amber-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="font-bold text-xs">Yedek Al & Üzerine Yaz</div>
                    <div className="text-[10px] opacity-80 mt-0.5">.bak yedeği alıp kaydı günceller</div>
                  </button>
                </div>

                {financeFeedback && (
                  <div
                    className={`p-3 rounded-xl border text-xs ${
                      financeFeedback.ok
                        ? 'bg-emerald-950/50 border-emerald-700 text-emerald-200'
                        : 'bg-rose-950/50 border-rose-700 text-rose-200'
                    }`}
                  >
                    <div className="font-bold">{financeFeedback.message}</div>
                    {financeFeedback.details && financeFeedback.details.length > 0 && (
                      <ul className="mt-1 list-disc list-inside text-[11px] opacity-90">
                        {financeFeedback.details.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                    {financeFeedback.ok && (
                      <div className="mt-1.5 text-[10px] text-emerald-300/90">
                        İpucu: Football Manager içinde "Oyunu Yükle" menüsünden güncellenen kaydı yükleyerek yeni bakiyeyi görebilirsiniz.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
          {editableClubs.length > 0 && (
            <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowFinanceModal(false)}
                className="h-10 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition"
              >
                Kapat
              </button>
              <button
                type="button"
                disabled={isSavingFinance || selectedClubUid === null}
                onClick={handleSaveClubBalance}
                className="flex-1 h-10 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition"
              >
                {isSavingFinance ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Kayıt dosyası paketleniyor...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Bakiyeyi Kaydet</span>
                  </>
                )}
              </button>
            </div>
          )}
        </Modal>
      )}

      {/* Memory Modal */}
      {showMemoryModal && (
        <Modal onClose={() => setShowMemoryModal(false)} panelClassName="max-w-md bg-slate-900 border border-slate-700">
          <ModalHeader
            icon={<Cpu className="w-4 h-4 text-indigo-400 shrink-0" />}
            title="Veri Modu ve Bellek"
            onClose={() => setShowMemoryModal(false)}
          />
          <div className="flex-1 min-h-0 overflow-y-auto p-5">
            <div className="space-y-4 text-xs text-slate-300">
              <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Kayıt Dosyası Okuyucu & Binary Editör (Tam Güvenli)</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Şu anki mod: FM 2027 kayıt dosyasını (.fm) doğrudan yerel diskten okur ve Zstandard konteynerini kayıpsız paketleyerek CA/PA, özellikler, sakatlıklar, sözleşmeler ve kulüp kasasını düzenler.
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
                  İpucu: Editörde bir değişiklik kaydettiğinizde Football Manager içinden güncellenen kaydı ("... (Edited).fm") yüklemeniz yeterlidir.
                </p>
              </div>
            </div>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950 shrink-0">
            <button
              onClick={() => setShowMemoryModal(false)}
              className="w-full h-9 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold text-xs transition"
            >
              Tamam
            </button>
          </div>
        </Modal>
      )}

      {/* Loan Tracker Modal */}
      {showLoanModal && (
        <LoanTrackerModal
          onClose={() => setShowLoanModal(false)}
          onLoansChanged={() => {
            if (onClubEdited) onClubEdited();
          }}
        />
      )}
    </header>
  );
};
