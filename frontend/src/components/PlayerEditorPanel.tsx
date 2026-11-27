import React, { useState, useEffect, useMemo } from 'react';
import {
  PlayerDetail,
  PlayerEditPayload,
  SaveEditMode,
  ManagedClubInfo,
  ContractClauseItem,
  TransferableClub,
  SquadSwapCandidate,
} from '../types/scout';
import {
  Save,
  RotateCcw,
  HeartPulse,
  Zap,
  Flame,
  Sparkles,
  Award,
  TrendingUp,
  Crown,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Landmark,
  FileCheck2,
  ArrowLeftRight,
  FileText,
  Target,
  Users,
  Search,
  Wrench,
} from 'lucide-react';

interface PlayerEditorPanelProps {
  defaultLoanEnd: string;
  player: PlayerDetail;
  managedClub?: ManagedClubInfo | null;
  onPlayerUpdated: (updatedPlayer: PlayerDetail) => void;
}

const SQUAD_STATUS_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: 'Yıldız Oyuncu (Star Player)' },
  { value: 2, label: 'Önemli Oyuncu (Important Player)' },
  { value: 3, label: 'İlk 11 Oyuncusu (Regular Starter)' },
  { value: 4, label: 'Rotasyon Oyuncusu (Squad Player)' },
  { value: 5, label: 'Hamle Oyuncusu (Impact Sub)' },
  { value: 7, label: 'Yedek Oyuncu (Fringe Player)' },
  { value: 9, label: 'Acil Durum Yedeği' },
  { value: 10, label: 'A Takım Adayı (Breakthrough)' },
  { value: 11, label: 'Gelecek Vaat Eden (Future Prospect)' },
  { value: 13, label: 'Genç Oyuncu' },
  { value: 14, label: 'B Takım Oyuncusu' },
  { value: 15, label: 'Birinci Kaleci' },
  { value: 16, label: 'Kupa Kalecisi' },
  { value: 17, label: 'Yerli Kupa Kalecisi' },
  { value: 18, label: 'Kıta Kupası Kalecisi' },
  { value: 20, label: 'Yedek Kaleci' },
  { value: 21, label: 'Acil Durum Kalecisi' },
  { value: 22, label: 'İhtiyaç Fazlası (Surplus)' },
];

const CONTRACT_TYPE_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: 'Tam Zamanlı Profesyonel' },
  { value: 3, label: 'Gençlik Sözleşmesi' },
];

const CLAUSE_KIND_OPTIONS: { value: number; label: string }[] = [
  { value: 0x00, label: 'Serbest Kalma Bedeli (Genel)' },
  { value: 0x01, label: 'Küme Düşme Serbest Kalma Bedeli' },
  { value: 0x02, label: 'Üst Lige Çıkamama Serbest Kalma' },
  { value: 0x0f, label: 'Küme Düşme Maaş İndirimi (%)' },
  { value: 0x10, label: 'Serbest Kalma Bedeli (Yabancı Kulüpler)' },
  { value: 0x11, label: 'Serbest Kalma Bedeli (Üst Lig Yerli)' },
  { value: 0x12, label: 'Serbest Kalma Bedeli (Yerli Kulüpler)' },
  { value: 0x16, label: 'Kulüp Uzatma Opsiyonu (Yıl)' },
  { value: 0x20, label: 'Maç Başı Ücret' },
  { value: 0x22, label: 'Gol Yememe Primi' },
  { value: 0x25, label: 'Milli Maç Primi' },
  { value: 0x26, label: 'Yedek Kulübesi Ücreti' },
  { value: 0x29, label: 'Sezonluk Gol+Asist Hedef Primi' },
];

const PARAM_ONLY_KINDS = new Set<number>([0x0f, 0x16]);

const TECHNICAL_ATTRS = [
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

const GK_ATTRS = [
  { key: 'aerial_reach', label: 'Hava Hakimiyeti' },
  { key: 'command_of_area', label: 'Ceza Sahası Hak.' },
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

const MENTAL_ATTRS = [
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

const PHYSICAL_ATTRS = [
  { key: 'acceleration', label: 'Hızlanma' },
  { key: 'agility', label: 'Çeviklik' },
  { key: 'balance', label: 'Denge' },
  { key: 'jumping_reach', label: 'Zıplama' },
  { key: 'natural_fitness', label: 'Doğal Form' },
  { key: 'pace', label: 'Hız' },
  { key: 'stamina', label: 'Dayanıklılık' },
  { key: 'strength', label: 'Güç' },
];

const HIDDEN_ATTRS = [
  { key: 'consistency', label: 'Tutarlılık (Consistency)', hint: 'Maçtan maça form istikrarı (Yüksek = İyi)' },
  { key: 'important_matches', label: 'Önemli Maçlar (Big Matches)', hint: 'Final ve derbi performansı (Yüksek = İyi)' },
  { key: 'injury_proneness', label: 'Sakatlık Eğilimi (Injury Proneness)', hint: '1 = Demir Adam, 20 = Kronik Sakat (Düşük = İyi)' },
  { key: 'dirtiness', label: 'Çirkeflik / Sertlik (Dirtiness)', hint: 'Kart görme eğilimi (Düşük = Temiz oyun)' },
  { key: 'versatility', label: 'Çok Yönlülük (Versatility)', hint: 'Farklı mevkilere adaptasyon hızı' },
];

const PERSONALITY_ATTRS = [
  { key: 'professionalism', label: 'Profesyonellik (Professionalism)' },
  { key: 'ambition', label: 'Hırs (Ambition)' },
  { key: 'pressure', label: 'Baskıya Dayanıklılık (Pressure)' },
  { key: 'loyalty', label: 'Sadakat (Loyalty)' },
  { key: 'temperament', label: 'Sakinlik / Mizaç (Temperament)' },
  { key: 'sportsmanship', label: 'Sportmenlik (Sportsmanship)' },
  { key: 'adaptability', label: 'Uyum (Adaptability)' },
  { key: 'controversy', label: 'Polemik / Tartışma (Controversy - Düşük İyi)' },
];

const POSITION_ITEMS = [
  { key: 'gk', code: 'GK', label: 'Kaleci' },
  { key: 'sw', code: 'SW', label: 'Libero' },
  { key: 'dl', code: 'DL', label: 'Sol Bek' },
  { key: 'dc', code: 'DC', label: 'Stoper' },
  { key: 'dr', code: 'DR', label: 'Sağ Bek' },
  { key: 'wbl', code: 'WBL', label: 'Sol Kanat Bek' },
  { key: 'wbr', code: 'WBR', label: 'Sağ Kanat Bek' },
  { key: 'dm', code: 'DM', label: 'Ön Libero' },
  { key: 'ml', code: 'ML', label: 'Sol Orta Saha' },
  { key: 'mc', code: 'MC', label: 'Merkez Orta Saha' },
  { key: 'mr', code: 'MR', label: 'Sağ Orta Saha' },
  { key: 'aml', code: 'AML', label: 'Sol Açık / Kanat' },
  { key: 'amc', code: 'AMC', label: 'Ofansif Orta Saha' },
  { key: 'amr', code: 'AMR', label: 'Sağ Açık / Kanat' },
  { key: 'stc', code: 'STC', label: 'Santrfor (ST)' },
];

const clamp = (val: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, Math.round(Number.isFinite(val) ? val : lo)));

export const PlayerEditorPanel: React.FC<PlayerEditorPanelProps> = ({
  player,
  defaultLoanEnd,
  managedClub,
  onPlayerUpdated,
}) => {
  const isGoalkeeper = (player.positions?.gk || 0) >= 15;

  const [subTab, setSubTab] = useState<
    'general' | 'transfer' | 'contract' | 'attributes' | 'hidden_pers' | 'positions'
  >('general');
  const [saveMode, setSaveMode] = useState<SaveEditMode>('edited_copy');

  const [ca, setCa] = useState<number>(player.ca);
  const [pa, setPa] = useState<number>(player.pa);
  const [condition, setCondition] = useState<number>(player.condition ?? 100);
  const [matchSharpness, setMatchSharpness] = useState<number>(player.match_sharpness ?? 100);
  const [leftFoot, setLeftFoot] = useState<number>(player.left_foot);
  const [rightFoot, setRightFoot] = useState<number>(player.right_foot);
  const [healInjury, setHealInjury] = useState<boolean>(false);
  const [wage, setWage] = useState<number>(player.wage || 0);
  const [contractStart, setContractStart] = useState<string>(
    player.contract_start && player.contract_start !== 'Bilinmiyor' ? player.contract_start : ''
  );
  const [contractEnd, setContractEnd] = useState<string>(
    player.contract_end && player.contract_end !== 'Bilinmiyor' ? player.contract_end : ''
  );
  const [squadStatus, setSquadStatus] = useState<number | null>(player.squad_status ?? null);
  const [contractType, setContractType] = useState<number | null>(player.contract_type ?? null);
  const [clauses, setClauses] = useState<ContractClauseItem[]>(() =>
    (player.clauses || []).map((c) => ({ ...c }))
  );
  const [loanEnd, setLoanEnd] = useState<string>(player.loan_info?.loan_end || '');
  const [loanWage, setLoanWage] = useState<number>(player.loan_info?.loan_wage ?? 0);
  const [recallLoan, setRecallLoan] = useState<boolean>(false);
  const [clubBalance, setClubBalance] = useState<number | null>(
    player.club_balance !== undefined ? player.club_balance : null
  );
  const [attributes, setAttributes] = useState<Record<string, number>>({ ...player.attributes });
  const [hidden, setHidden] = useState<Record<string, number>>({ ...player.hidden });
  const [personality, setPersonality] = useState<Record<string, number>>({
    ...(player.personality as unknown as Record<string, number>),
  });
  const [positions, setPositions] = useState<Record<string, number>>({ ...player.positions });

  // Transfer & Editor-Loan Tab State
  const [transferMode, setTransferMode] = useState<'editor_loan' | 'permanent' | 'swap'>('editor_loan');
  const [transferableClubs, setTransferableClubs] = useState<TransferableClub[]>([]);
  const [apiManagedClub, setApiManagedClub] = useState<ManagedClubInfo | null>(managedClub || null);
  const [loadingClubs, setLoadingClubs] = useState<boolean>(false);
  const [clubQuery, setClubQuery] = useState<string>('');
  const [targetClubUid, setTargetClubUid] = useState<number | null>(null);
  const [swapCandidates, setSwapCandidates] = useState<SquadSwapCandidate[]>([]);
  const [loadingSquad, setLoadingSquad] = useState<boolean>(false);
  const [swapPlayerUid, setSwapPlayerUid] = useState<number | null>(null);
  const [transferFee, setTransferFee] = useState<number>(0);
  const [transferWage, setTransferWage] = useState<number>(player.wage || 1000);
  const [transferContractEnd, setTransferContractEnd] = useState<string>(
    player.contract_end && player.contract_end !== 'Bilinmiyor' ? player.contract_end : '2029-06-30'
  );
  const [transferSquadStatus, setTransferSquadStatus] = useState<number>(1);
  const [loanReturnDate, setLoanReturnDate] = useState<string>('');
  const [isTransferring, setIsTransferring] = useState<boolean>(false);

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    title: string;
    changes: string[];
    fileName?: string;
    backupPath?: string | null;
  } | null>(null);

  const resetToPlayer = (p: PlayerDetail) => {
    setCa(p.ca);
    setPa(p.pa);
    setCondition(p.condition ?? 100);
    setMatchSharpness(p.match_sharpness ?? 100);
    setLeftFoot(p.left_foot);
    setRightFoot(p.right_foot);
    setHealInjury(false);
    setWage(p.wage || 0);
    setContractStart(p.contract_start && p.contract_start !== 'Bilinmiyor' ? p.contract_start : '');
    setContractEnd(p.contract_end && p.contract_end !== 'Bilinmiyor' ? p.contract_end : '');
    setSquadStatus(p.squad_status ?? null);
    setContractType(p.contract_type ?? null);
    setClauses((p.clauses || []).map((c) => ({ ...c })));
    setLoanEnd(p.loan_info?.loan_end || '');
    setLoanWage(p.loan_info?.loan_wage ?? 0);
    setRecallLoan(false);
    setClubBalance(p.club_balance !== undefined ? p.club_balance : null);
    setAttributes({ ...p.attributes });
    setHidden({ ...p.hidden });
    setPersonality({ ...(p.personality as unknown as Record<string, number>) });
    setPositions({ ...p.positions });
    setTransferWage(p.wage || 1000);
    setTransferContractEnd(p.contract_end && p.contract_end !== 'Bilinmiyor' ? p.contract_end : '2029-06-30');
    setTransferFee(0);
    setSwapPlayerUid(null);
  };

  useEffect(() => {
    resetToPlayer(player);
  }, [player]);

  useEffect(() => {
    if (managedClub) {
      setApiManagedClub(managedClub);
    }
  }, [managedClub]);

  // Fetch transferable clubs when Transfer tab is opened
  useEffect(() => {
    if (subTab !== 'transfer' || transferableClubs.length > 0) return;
    setLoadingClubs(true);
    fetch('/api/clubs/transferable')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const clubs: TransferableClub[] = data.clubs || [];
        setTransferableClubs(clubs);
        if (data.managed_club) {
          setApiManagedClub(data.managed_club);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingClubs(false));
  }, [subTab, transferableClubs.length, player.club_uid]);

  // Fetch target club squad when swap mode is selected
  useEffect(() => {
    if (subTab !== 'transfer' || transferMode !== 'swap' || targetClubUid === null) {
      return;
    }
    setLoadingSquad(true);
    setSwapPlayerUid(null);
    fetch(`/api/clubs/${targetClubUid}/squad`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const list: SquadSwapCandidate[] = data?.players || [];
        setSwapCandidates(list);
        if (list.length > 0) {
          setSwapPlayerUid(list[0].uid);
        }
      })
      .catch(() => setSwapCandidates([]))
      .finally(() => setLoadingSquad(false));
  }, [subTab, transferMode, targetClubUid]);

  // Compute exact diff against base `player`
  const diffPayload = useMemo(() => {
    const payload: PlayerEditPayload = { save_mode: saveMode };
    let count = 0;

    if (ca !== player.ca) {
      payload.ca = clamp(ca, 0, 200);
      count++;
    }
    if (pa !== player.pa) {
      payload.pa = clamp(pa, -10, 200);
      count++;
    }
    if (condition !== (player.condition ?? 100)) {
      payload.condition = clamp(condition, 1, 100);
      count++;
    }
    if (matchSharpness !== (player.match_sharpness ?? 100)) {
      payload.match_sharpness = clamp(matchSharpness, 1, 100);
      count++;
    }
    if (leftFoot !== player.left_foot) {
      payload.left_foot = clamp(leftFoot, 1, 20);
      count++;
    }
    if (rightFoot !== player.right_foot) {
      payload.right_foot = clamp(rightFoot, 1, 20);
      count++;
    }
    if (healInjury) {
      payload.heal_injury = true;
      count++;
    }
    if (wage !== (player.wage || 0)) {
      payload.wage = clamp(wage, 0, 10_000_000);
      count++;
    }
    const origStart = player.contract_start && player.contract_start !== 'Bilinmiyor' ? player.contract_start : '';
    if (contractStart && contractStart !== origStart) {
      payload.contract_start = contractStart;
      count++;
    }
    const origEnd = player.contract_end && player.contract_end !== 'Bilinmiyor' ? player.contract_end : '';
    if (contractEnd && contractEnd !== origEnd) {
      payload.contract_end = contractEnd;
      count++;
    }
    if (squadStatus !== null && squadStatus !== (player.squad_status ?? null)) {
      payload.squad_status = squadStatus;
      count++;
    }
    if (contractType !== null && contractType !== (player.contract_type ?? null)) {
      payload.contract_type = contractType;
      count++;
    }

    const origClauses = player.clauses || [];
    const changedClauses: { index: number; kind: number; value: number | null; parameter: number | null }[] = [];
    clauses.forEach((c) => {
      const orig = origClauses.find((o) => o.index === c.index);
      if (
        !orig ||
        c.kind !== orig.kind ||
        (c.value ?? null) !== (orig.value ?? null) ||
        (c.parameter ?? null) !== (orig.parameter ?? null)
      ) {
        changedClauses.push({
          index: c.index,
          kind: c.kind,
          value: c.value ?? null,
          parameter: c.parameter ?? null,
        });
      }
    });
    if (changedClauses.length > 0) {
      payload.clauses = changedClauses;
      count += changedClauses.length;
    }

    if (player.on_loan) {
      if (recallLoan) {
        payload.recall_loan = true;
        count++;
      } else {
        const origLoanEnd = player.loan_info?.loan_end || '';
        if (loanEnd && loanEnd !== origLoanEnd) {
          payload.loan_end = loanEnd;
          count++;
        }
      }
      if (loanWage !== (player.loan_info?.loan_wage ?? 0)) {
        payload.loan_wage = clamp(loanWage, 0, 10_000_000);
        count++;
      }
    }

    if (
      clubBalance !== null &&
      player.club_balance !== null &&
      player.club_balance !== undefined &&
      Math.round(clubBalance) !== player.club_balance
    ) {
      payload.club_uid = player.club_uid;
      payload.club_balance = Math.round(clubBalance);
      count++;
    }

    const attrDiff: Record<string, number> = {};
    for (const [k, v] of Object.entries(attributes)) {
      if (clamp(v, 1, 20) !== (player.attributes[k] ?? 10)) {
        attrDiff[k] = clamp(v, 1, 20);
        count++;
      }
    }
    if (Object.keys(attrDiff).length > 0) {
      payload.attributes = attrDiff;
    }

    const hiddenDiff: Record<string, number> = {};
    for (const [k, v] of Object.entries(hidden)) {
      const baseH = (player.hidden as unknown as Record<string, number>)[k] ?? 10;
      if (clamp(v, 1, 20) !== baseH) {
        hiddenDiff[k] = clamp(v, 1, 20);
        count++;
      }
    }
    if (Object.keys(hiddenDiff).length > 0) {
      payload.hidden = hiddenDiff;
    }

    const persDiff: Record<string, number> = {};
    for (const [k, v] of Object.entries(personality)) {
      const baseP = (player.personality as unknown as Record<string, number>)[k] ?? 10;
      if (clamp(v, 1, 20) !== baseP) {
        persDiff[k] = clamp(v, 1, 20);
        count++;
      }
    }
    if (Object.keys(persDiff).length > 0) {
      payload.personality = persDiff;
    }

    const posDiff: Record<string, number> = {};
    for (const [k, v] of Object.entries(positions)) {
      const basePos = Math.max(1, player.positions[k] || 1);
      if (clamp(v, 1, 20) !== basePos) {
        posDiff[k] = clamp(v, 1, 20);
        count++;
      }
    }
    if (Object.keys(posDiff).length > 0) {
      payload.positions = posDiff;
    }

    return { payload, count };
  }, [
    saveMode,
    ca,
    pa,
    condition,
    matchSharpness,
    leftFoot,
    rightFoot,
    healInjury,
    wage,
    contractStart,
    contractEnd,
    squadStatus,
    contractType,
    clauses,
    loanEnd,
    loanWage,
    recallLoan,
    clubBalance,
    attributes,
    hidden,
    personality,
    positions,
    player,
  ]);

  // Quick Presets
  const applyHealAndFitness = () => {
    setFeedback(null);
    if (player.is_injured) {
      setHealInjury(true);
    }
    setCondition(100);
    setMatchSharpness(100);
  };

  const applyFullPotential = () => {
    setFeedback(null);
    const target = Math.max(ca, pa);
    setCa(target);
    if (player.projection_views?.full_pa?.attributes) {
      setAttributes((prev) => ({
        ...prev,
        ...player.projection_views!.full_pa.attributes,
      }));
    }
  };

  const applyWonderkid = () => {
    setFeedback(null);
    setPa(200);
    setHidden((prev) => ({
      ...prev,
      consistency: Math.max(prev.consistency || 10, 18),
      important_matches: Math.max(prev.important_matches || 10, 18),
      injury_proneness: Math.min(prev.injury_proneness || 10, 2),
    }));
  };

  const applyModelCitizen = () => {
    setFeedback(null);
    setAttributes((prev) => ({ ...prev, determination: 20 }));
    setPersonality({
      professionalism: 20,
      ambition: 19,
      pressure: 19,
      loyalty: 19,
      temperament: 19,
      sportsmanship: 19,
      adaptability: 19,
      controversy: 2,
    });
    setHidden((prev) => ({
      ...prev,
      dirtiness: Math.min(prev.dirtiness || 10, 4),
    }));
  };

  const applyBoostAllPlusTwo = () => {
    setFeedback(null);
    const skipKeys = new Set(['dirtiness', 'injury_proneness', 'eccentricity']);
    setAttributes((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (!skipKeys.has(k)) {
          next[k] = clamp((next[k] || 10) + 2, 1, 20);
        }
      }
      return next;
    });
    setCa((prev) => clamp(prev + 15, 0, 200));
    setPa((prev) => clamp(Math.max(prev, ca + 15), 0, 200));
  };

  const applyMaxLegend = () => {
    setFeedback(null);
    setCa(200);
    setPa(200);
    setCondition(100);
    setMatchSharpness(100);
    setLeftFoot(20);
    setRightFoot(20);
    if (player.is_injured) setHealInjury(true);

    const nextAttrs = { ...attributes };
    for (const item of [...TECHNICAL_ATTRS, ...MENTAL_ATTRS, ...PHYSICAL_ATTRS, ...(isGoalkeeper ? GK_ATTRS : [])]) {
      if (item.key === 'eccentricity') continue;
      nextAttrs[item.key] = 20;
    }
    setAttributes(nextAttrs);
    setHidden({
      consistency: 20,
      important_matches: 20,
      injury_proneness: 1,
      dirtiness: 2,
      versatility: 20,
    });
  };

  const handleSave = async () => {
    if (diffPayload.count === 0) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/editor/player/${player.uid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(diffPayload.payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Kayıt dosyası düzenlenemedi.');
      }

      setFeedback({
        ok: true,
        title: data.changed
          ? `Kayıt başarıyla güncellendi (${data.elapsed_seconds} sn)`
          : 'Değişiklik algılanmadı',
        changes: data.applied_changes || [],
        fileName: data.output_file_name,
        backupPath: data.backup_path,
      });

      if (data.player) {
        onPlayerUpdated(data.player);
      }
    } catch (err: any) {
      setFeedback({
        ok: false,
        title: err?.message || 'Düzenleme sırasında hata oluştu.',
        changes: [],
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTransferSubmit = async (
    overrideClubUid?: number,
    overrideMode?: 'editor_loan' | 'permanent' | 'swap' | 'recall'
  ) => {
    const destUid = overrideClubUid ?? selectedTargetClub?.club_uid;
    const modeToUse = overrideMode ?? transferMode;
    if (destUid === undefined) return;
    if (modeToUse === 'swap' && !swapPlayerUid) {
      setFeedback({
        ok: false,
        title: '1’e 1 takas için hedef kulüpten bir oyuncu seçmelisiniz.',
        changes: [],
      });
      return;
    }

    setIsTransferring(true);
    setFeedback(null);
    try {
      const isLoan = modeToUse === 'editor_loan';
      const bodyPayload: Record<string, any> = {
        mode: modeToUse,
        target_club_uid: destUid,
        squad_status: modeToUse === 'recall' ? undefined : transferSquadStatus,
        save_mode: saveMode,
      };
      if (modeToUse === 'swap' && swapPlayerUid) {
        bodyPayload.swap_player_uid = swapPlayerUid;
      }
      if (!isLoan && modeToUse !== 'recall' && transferFee > 0) {
        bodyPayload.transfer_fee = Math.round(transferFee);
      }
      if (modeToUse !== 'recall' && transferWage >= 0) {
        bodyPayload.wage = Math.round(transferWage);
      }
      if (!isLoan && modeToUse !== 'recall' && transferContractEnd) {
        bodyPayload.contract_end = transferContractEnd;
      }
      if (isLoan && loanReturnDate) {
        bodyPayload.loan_return_date = loanReturnDate;
      }

      const res = await fetch(`/api/editor/transfer/${player.uid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Transfer / kiralama işlemi gerçekleştirilemedi.');
      }

      setFeedback({
        ok: true,
        title:
          modeToUse === 'editor_loan'
            ? `Resmi kiralık gönderildi & takibe alındı (${data.elapsed_seconds} sn)`
            : modeToUse === 'recall'
            ? `Geri çağırma işlemi tamamlandı (${data.elapsed_seconds} sn)`
            : modeToUse === 'swap'
            ? `1’e 1 Takas tamamlandı (${data.elapsed_seconds} sn)`
            : `Transfer tamamlandı (${data.elapsed_seconds} sn)`,
        changes: data.applied_changes || [],
        fileName: data.output_file_name,
        backupPath: data.backup_path,
      });

      if (data.player) {
        onPlayerUpdated(data.player);
      }
    } catch (err: any) {
      setFeedback({
        ok: false,
        title: err?.message || 'Transfer işlemi sırasında hata oluştu.',
        changes: [],
      });
    } finally {
      setIsTransferring(false);
    }
  };

  const handleLoanMagnet = async () => {
    setIsTransferring(true);
    setFeedback(null);
    try {
      const magnetPayload: PlayerEditPayload = {
        wage: 250,
        condition: 100,
        match_sharpness: 100,
        squad_status: 22,
        save_mode: saveMode,
      };
      const res = await fetch(`/api/editor/player/${player.uid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(magnetPayload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Kiralık teklifi mıknatısı uygulanamadı.');
      }
      setFeedback({
        ok: true,
        title: `Resmi Kiralık Teklifi Mıknatısı uygulandı (${data.elapsed_seconds} sn)`,
        changes: data.applied_changes || [],
        fileName: data.output_file_name,
        backupPath: data.backup_path,
      });
      if (data.player) {
        onPlayerUpdated(data.player);
      }
    } catch (err: any) {
      setFeedback({
        ok: false,
        title: err?.message || 'İşlem sırasında hata oluştu.',
        changes: [],
      });
    } finally {
      setIsTransferring(false);
    }
  };

  const handleDirectNativeLoanPatch = async (patch: Partial<PlayerEditPayload>, titleMsg: string) => {
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/editor/player/${player.uid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...patch, save_mode: saveMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Kiralık sözleşmesi güncellenemedi.');
      }
      setFeedback({
        ok: true,
        title: `${titleMsg} (${data.elapsed_seconds} sn)`,
        changes: data.applied_changes || [],
        fileName: data.output_file_name,
        backupPath: data.backup_path,
      });
      if (data.player) {
        onPlayerUpdated(data.player);
      }
    } catch (err: any) {
      setFeedback({
        ok: false,
        title: err?.message || 'Kiralık düzenlemesi sırasında hata oluştu.',
        changes: [],
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSquadRepair = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/editor/squad-repair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player_uids: [player.uid],
          save_mode: saveMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Kadro dizisi onarılamadı.');
      }
      setFeedback({
        ok: true,
        title: `Kadro dizisi onarıldı (${data.elapsed_seconds} sn)`,
        changes: data.applied_changes || [],
        fileName: data.output_file_name,
        backupPath: data.backup_path,
      });
      if (data.player) {
        onPlayerUpdated(data.player);
      }
    } catch (err: any) {
      setFeedback({
        ok: false,
        title: err?.message || 'Kadro onarımı sırasında hata oluştu.',
        changes: [],
      });
    } finally {
      setIsSaving(false);
    }
  };

  const applyQuickReleaseClause = (amount: number) => {
    setFeedback(null);
    if (clauses.length === 0) return;
    setClauses((prev) => {
      const next = prev.map((c) => ({ ...c }));
      const releaseKinds = new Set([0x00, 0x01, 0x02, 0x10, 0x11, 0x12]);
      let idx = next.findIndex((c) => releaseKinds.has(c.kind));
      if (idx === -1) idx = 0;
      next[idx] = {
        ...next[idx],
        kind: releaseKinds.has(next[idx].kind) ? next[idx].kind : 0x00,
        kind_label: CLAUSE_KIND_OPTIONS.find((k) => k.value === (releaseKinds.has(next[idx].kind) ? next[idx].kind : 0x00))?.label || 'Serbest Kalma Bedeli (Genel)',
        value: amount,
      };
      return next;
    });
  };

  const effectiveManagedClub = apiManagedClub || managedClub || null;
  const filteredClubs = useMemo(() => {
    const q = clubQuery.trim().toLowerCase();
    const others = transferableClubs.filter((c) => c.club_uid !== player.club_uid);
    if (!q) return others;
    return others.filter(
      (c) =>
        c.club_name.toLowerCase().includes(q) ||
        c.short_name.toLowerCase().includes(q)
    );
  }, [transferableClubs, clubQuery, player.club_uid]);

  const selectedTargetClub = useMemo(
    () => filteredClubs.find((c) => c.club_uid === targetClubUid) || null,
    [filteredClubs, targetClubUid]
  );

  const selectedSwapCandidate = useMemo(
    () => swapCandidates.find((p) => p.uid === swapPlayerUid) || null,
    [swapCandidates, swapPlayerUid]
  );

  const renderNumberStepper = (
    val: number,
    baseVal: number,
    onChangeVal: (next: number) => void,
    minVal: number = 1,
    maxVal: number = 20
  ) => {
    const isModified = val !== baseVal;
    return (
      <div className="flex items-center gap-1 shrink-0 font-mono tabular-nums">
        {isModified && (
          <span className="text-[10px] text-amber-400 font-bold mr-0.5">{baseVal}→</span>
        )}
        <button
          type="button"
          onClick={() => onChangeVal(clamp(val - 1, minVal, maxVal))}
          className="w-5 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center justify-center transition"
        >
          -
        </button>
        <input
          type="number"
          min={minVal}
          max={maxVal}
          value={val}
          onChange={(e) => onChangeVal(clamp(Number(e.target.value), minVal, maxVal))}
          className={`w-10 h-6 rounded text-center text-xs font-bold focus:outline-none border ${
            isModified
              ? 'bg-emerald-950 text-emerald-300 border-emerald-500'
              : val >= 16
              ? 'bg-slate-950 text-emerald-400 border-slate-700'
              : val >= 13
              ? 'bg-slate-950 text-cyan-300 border-slate-800'
              : 'bg-slate-950 text-slate-200 border-slate-800'
          }`}
        />
        <button
          type="button"
          onClick={() => onChangeVal(clamp(val + 1, minVal, maxVal))}
          className="w-5 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center justify-center transition"
        >
          +
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Feedback Toast / Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-start justify-between gap-4 ${
            feedback.ok
              ? 'bg-emerald-950/50 border-emerald-600/70 text-emerald-100'
              : 'bg-rose-950/50 border-rose-600/70 text-rose-100'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-sm">
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span>{feedback.title}</span>
            </div>
            {feedback.changes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {feedback.changes.map((chg, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded-md bg-emerald-900/60 border border-emerald-700/60 text-[11px] font-mono text-emerald-200"
                  >
                    {chg}
                  </span>
                ))}
              </div>
            )}
            {feedback.ok && feedback.fileName && (
              <p className="text-[11px] text-emerald-300/95 pt-1">
                <FileCheck2 className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                Aktif dosya: <strong>{feedback.fileName}</strong> — Oyunda görmek için Football Manager içinde{' '}
                <strong>"Oyunu Yükle (Load Game)"</strong> menüsünden bu dosyayı açmanız yeterlidir.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-white font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Orphaned Squad Array Repair Banner */}
      {player.needs_squad_repair && (
        <div className="p-4 rounded-xl bg-amber-950/45 border border-amber-600/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-bold text-amber-200 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Kadro Dizisinde Eksik Kayıt Algılandı</span>
            </div>
            <p className="text-[11px] text-amber-100/85 leading-relaxed">
              Bu oyuncu veritabanında <strong>{player.club_name}</strong> oyuncusu olarak kayıtlı ancak kulübün kadro dizisinde (`squad_array`) eksik olduğu için oyun içi Kadro ekranında görünmez. Tek tıkla kadro dizisine geri ekleyebilirsiniz.
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving || isTransferring}
            onClick={handleSquadRepair}
            className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shrink-0 shadow-md transition"
          >
            {isSaving ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wrench className="w-3.5 h-3.5" />
            )}
            <span>Kadro Dizisine Ekle (Onar)</span>
          </button>
        </div>
      )}

      {/* One-Click Presets */}
      <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-cyan-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tek Tık Hızlı Editör İşlemleri</span>
          </span>
          <span className="text-[10px] text-slate-400">
            Seçtikten sonra sağ alttaki "Değişiklikleri Kaydet" butonuna basın
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={applyHealAndFitness}
            className={`h-8 px-3 rounded-lg font-semibold flex items-center gap-1.5 border transition ${
              player.is_injured
                ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400 shadow-md'
                : 'bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border-emerald-800/70'
            }`}
          >
            <HeartPulse className="w-3.5 h-3.5" />
            <span>
              {player.is_injured
                ? 'Sakatlığı İyileştir (1 Gün) + %100 Kondisyon'
                : '%100 Kondisyon & Maç Keskinliği'}
            </span>
          </button>

          <button
            type="button"
            onClick={applyFullPotential}
            className="h-8 px-3 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 text-amber-300 border border-amber-700/60 font-semibold flex items-center gap-1.5 transition"
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>Tam Potansiyele Ulaştır (CA = {Math.max(ca, pa)})</span>
          </button>

          <button
            type="button"
            onClick={applyWonderkid}
            className="h-8 px-3 rounded-lg bg-purple-950/60 hover:bg-purple-900/60 text-purple-300 border border-purple-700/60 font-semibold flex items-center gap-1.5 transition"
          >
            <Zap className="w-3.5 h-3.5 text-purple-400" />
            <span>200 PA + Demir Adam Yap</span>
          </button>

          <button
            type="button"
            onClick={applyModelCitizen}
            className="h-8 px-3 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-700/60 font-semibold flex items-center gap-1.5 transition"
          >
            <Award className="w-3.5 h-3.5 text-cyan-400" />
            <span>Model Vatandaş Karakteri</span>
          </button>

          <button
            type="button"
            onClick={applyBoostAllPlusTwo}
            className="h-8 px-3 rounded-lg bg-indigo-950/60 hover:bg-indigo-900/60 text-indigo-300 border border-indigo-700/60 font-semibold flex items-center gap-1.5 transition"
          >
            <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
            <span>Tüm Özellikler +2</span>
          </button>

          <button
            type="button"
            onClick={applyMaxLegend}
            className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-200 border border-amber-800/50 font-semibold flex items-center gap-1.5 transition"
          >
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            <span>Hepsini 20 Yap (Efsane)</span>
          </button>
        </div>
      </div>

      {/* Editor Sub-navigation */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'general', label: 'Genel & Sağlık' },
            { id: 'transfer', label: 'Transfer & Kiralık' },
            { id: 'contract', label: 'Kontrat & Maddeler' },
            { id: 'attributes', label: 'Teknik, Zihinsel & Fiziksel (1-20)' },
            { id: 'hidden_pers', label: 'Gizli Özellikler & Kişilik' },
            { id: 'positions', label: 'Mevki Puanları (15 Mevki)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition flex items-center gap-1.5 ${
                subTab === t.id
                  ? 'bg-cyan-400 text-slate-950 shadow-sm'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {t.id === 'transfer' && <ArrowLeftRight className="w-3.5 h-3.5" />}
              {t.id === 'contract' && <FileText className="w-3.5 h-3.5" />}
              <span>{t.label}</span>
              {t.id === 'transfer' && player.on_loan && (
                <span className="px-1.5 py-0.2 rounded bg-sky-500/25 text-sky-300 text-[9px] font-bold">
                  Kiralık
                </span>
              )}
              {t.id === 'contract' && clauses.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                    subTab === 'contract' ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {clauses.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {diffPayload.count > 0 && (
          <button
            type="button"
            onClick={() => {
              resetToPlayer(player);
              setFeedback(null);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1 text-[11px] font-semibold shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Sıfırla ({diffPayload.count})</span>
          </button>
        )}
      </div>

      {/* SUBTAB TRANSFER & KİRALIK */}
      {subTab === 'transfer' && (
        <div className="space-y-4">
          {/* Active Native FM Loan Card (if player.on_loan) */}
          {player.on_loan && player.loan_info && (
            <div className="bg-sky-950/35 border border-sky-700/60 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-sky-800/60 pb-2.5">
                <div className="flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-sky-400 shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-sky-200">
                      Aktif Resmi Kiralık Sözleşmesi
                    </h4>
                    <p className="text-[11px] text-sky-300/80">
                      Ana Kulüp: <strong>{player.loan_info.parent_club_name || 'Bilinmiyor'}</strong>
                      {player.loan_info.loan_end ? ` • Bitiş: ${player.loan_info.loan_end}` : ''}
                      {` • Kiralık Maaşı: €${(player.loan_info.loan_wage || 0).toLocaleString()}/hf`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isSaving || isTransferring}
                    onClick={() => {
                      setRecallLoan(true);
                      handleDirectNativeLoanPatch(
                        { recall_loan: true },
                        'Resmi kiralık yarın bitecek şekilde ayarlandı'
                      );
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] transition"
                  >
                    ↩️ Kiralamayı Yarın Bitir (1 Gün)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecallLoan(false);
                      const base = loanEnd || '2035-06-30';
                      const d = new Date(base);
                      if (!isNaN(d.getTime())) {
                        d.setFullYear(d.getFullYear() + 1);
                        setLoanEnd(d.toISOString().slice(0, 10));
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-900/70 hover:bg-sky-800 text-sky-200 border border-sky-700 font-semibold text-[11px] transition"
                  >
                    +1 Yıl Uzat
                  </button>
                  {player.loan_info.parent_club_uid &&
                    transferableClubs.some((c) => c.club_uid === player.loan_info?.parent_club_uid) && (
                      <button
                        type="button"
                        disabled={isSaving || isTransferring}
                        onClick={() =>
                          handleTransferSubmit(player.loan_info!.parent_club_uid!, 'recall')
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] transition"
                      >
                        Ana Kulübüne Anında Döndür
                      </button>
                    )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-[11px] text-sky-200/80 mb-1">Kiralık Bitiş Tarihi</label>
                  <input
                    type="date"
                    value={loanEnd}
                    onChange={(e) => {
                      setRecallLoan(false);
                      setLoanEnd(e.target.value);
                    }}
                    className="w-full h-9 bg-slate-950 border border-sky-700/60 rounded-lg px-3 font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-sky-200/80 mb-1">Kiralık Maaş Katkısı (€/hf)</label>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    step={500}
                    value={loanWage}
                    onChange={(e) => setLoanWage(Math.max(0, Number(e.target.value)))}
                    className="w-full h-9 bg-slate-950 border border-sky-700/60 rounded-lg px-3 font-mono font-bold text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <label className="h-9 px-3 rounded-lg bg-slate-950/70 border border-sky-800/70 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recallLoan}
                    onChange={(e) => setRecallLoan(e.target.checked)}
                    className="rounded accent-amber-400"
                  />
                  <span className="text-[11px] font-semibold text-amber-200">
                    Değişiklikle Geri Çağır (Oyun +1 Gün)
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Main Transfer & Editor-Loan Card */}
          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h4 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                  <ArrowLeftRight className="w-4 h-4 text-cyan-400" />
                  <span>Kulüp Transferi, 1’e 1 Takas & Editör Kiralaması</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Mevcut kulüp: <strong className="text-slate-200">{player.club_name}</strong>
                  {effectiveManagedClub
                    ? ` • Yönettiğiniz kulüp: ${effectiveManagedClub.club_name}`
                    : ''}
                </p>
              </div>

              {effectiveManagedClub && player.club_uid !== effectiveManagedClub.club_uid && (
                <button
                  type="button"
                  onClick={() => {
                    setClubQuery('');
                    setTargetClubUid(effectiveManagedClub.club_uid);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] flex items-center gap-1.5 shadow transition shrink-0"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Hedef olarak seç ({effectiveManagedClub.club_name})</span>
                </button>
              )}
            </div>

            {/* Mode Selector */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {[
                {
                  id: 'editor_loan' as const,
                  title: 'Kiralık Gönder (Resmi Kiralık)',
                  desc: 'Ana kulüp sözleşmesi korunur, oyunda Kiralık (on_loan) görünür ve otomatik geri döner.',
                  activeCls: 'bg-sky-950/70 border-sky-500 text-sky-100',
                  onPick: () => {
                    setTransferMode('editor_loan');
                    setTransferSquadStatus(1);
                    setTransferFee(0);
                  },
                },
                {
                  id: 'permanent' as const,
                  title: 'Temelli (Kalıcı) Transfer',
                  desc: 'Oyuncuyu bonservisle/bedelsiz seçilen kulübün kadrosuna kalıcı olarak taşır.',
                  activeCls: 'bg-cyan-950/70 border-cyan-500 text-cyan-100',
                  onPick: () => {
                    setTransferMode('permanent');
                    setTransferSquadStatus(3);
                  },
                },
                {
                  id: 'swap' as const,
                  title: '1’e 1 Oyuncu Takası',
                  desc: 'Bu oyuncuyu hedef kulübe verirken karşı kulüpten bir oyuncuyu eski kulübüne alır.',
                  activeCls: 'bg-purple-950/70 border-purple-500 text-purple-100',
                  onPick: () => {
                    setTransferMode('swap');
                    setTransferSquadStatus(3);
                  },
                },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={m.onPick}
                  className={`p-3 rounded-xl border text-left transition ${
                    transferMode === m.id
                      ? m.activeCls
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <div className="font-bold text-xs">{m.title}</div>
                  <div className="text-[10px] opacity-85 mt-1 leading-relaxed">{m.desc}</div>
                </button>
              ))}
            </div>

            {/* Destination Club Selector */}
            {loadingClubs ? (
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                <span>Transfer edilebilir kulüpler yükleniyor...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Hedef Kulüp Ara ({filteredClubs.length} kulüp)
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={clubQuery}
                      onChange={(e) => {
                        setClubQuery(e.target.value);
                        setTargetClubUid(null);
                      }}
                      placeholder="Kulüp adı yazın (örn: Göztepe, Ajax, Porto)..."
                      className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Hedef Kulüp Seçimi
                    {selectedTargetClub
                      ? ` (${selectedTargetClub.player_count} oyuncu${
                          selectedTargetClub.balance !== null
                            ? ` • €${selectedTargetClub.balance.toLocaleString()}`
                            : ''
                        })`
                      : ''}
                  </label>
                  <select
                    aria-label="Hedef kulüp"
                    value={selectedTargetClub?.club_uid ?? ''}
                    onChange={(e) =>
                      setTargetClubUid(e.target.value ? Number(e.target.value) : null)
                    }
                    className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-3 text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="" disabled>Hedef kulübü seçin</option>
                    {filteredClubs.map((c) => (
                      <option key={c.club_uid} value={c.club_uid} className="bg-slate-900">
                        {c.club_name} ({c.player_count} oyuncu)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Swap Candidate Picker */}
            {transferMode === 'swap' && (
              <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-800/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-purple-200 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-purple-400" />
                    <span>
                      Takasta {player.club_name} Kulübüne Gelecek Oyuncu ({selectedTargetClub?.club_name || 'Hedef Kulüp'})
                    </span>
                  </span>
                  {selectedSwapCandidate && (
                    <span className="text-[11px] font-mono text-purple-300">
                      CA {selectedSwapCandidate.ca} • PA {selectedSwapCandidate.pa} •{' '}
                      {selectedSwapCandidate.natural_positions.join('/') || '—'}
                    </span>
                  )}
                </div>

                {loadingSquad ? (
                  <div className="text-[11px] text-purple-300 flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Hedef kulüp kadrosu yükleniyor...</span>
                  </div>
                ) : swapCandidates.length === 0 ? (
                  <div className="text-[11px] text-rose-300">
                    Bu kulüpte takas edilebilecek sözleşmeli oyuncu bulunamadı.
                  </div>
                ) : (
                  <select
                    value={swapPlayerUid ?? ''}
                    onChange={(e) =>
                      setSwapPlayerUid(e.target.value ? Number(e.target.value) : null)
                    }
                    className="w-full h-9 bg-slate-950 border border-purple-700/60 rounded-lg px-3 text-slate-100 focus:outline-none focus:border-purple-400"
                  >
                    {swapCandidates.map((cand) => (
                      <option key={cand.uid} value={cand.uid} className="bg-slate-900">
                        {cand.name} ({cand.age} yaş • CA {cand.ca} / PA {cand.pa} •{' '}
                        {cand.natural_positions.join(',') || '—'} • €{cand.wage.toLocaleString()}/hf)
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* Transfer Contract Terms & Fee */}
            {transferMode === 'editor_loan' ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Kiralık Kadro Statüsü</label>
                  <select
                    value={transferSquadStatus}
                    onChange={(e) => setTransferSquadStatus(Number(e.target.value))}
                    className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-2.5 text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {SQUAD_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-slate-900">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-slate-400">Kiralık Maaş Katkısı (€/hf)</label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setTransferWage(0)}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
                      >
                        %0
                      </button>
                      <button
                        type="button"
                        onClick={() => setTransferWage(player.wage || 0)}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
                      >
                        %100
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    step={500}
                    value={transferWage}
                    onChange={(e) => setTransferWage(Math.max(0, Number(e.target.value)))}
                    className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-3 font-mono font-bold text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-sky-300">Kiralık bitişi</label>
                    {loanReturnDate && (
                      <button
                        type="button"
                        onClick={() => setLoanReturnDate('')}
                        className="text-[10px] text-sky-400 hover:underline"
                      >
                        Sezon Sonu
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    aria-label="Kiralık bitişi"
                    value={loanReturnDate || defaultLoanEnd}
                    onChange={(e) => setLoanReturnDate(e.target.value)}
                    className="w-full h-9 bg-slate-950 border border-sky-700/60 rounded-lg px-3 font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Yeni Kadro Statüsü</label>
                  <select
                    value={transferSquadStatus}
                    onChange={(e) => setTransferSquadStatus(Number(e.target.value))}
                    className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-2.5 text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {SQUAD_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-slate-900">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Yeni Haftalık Maaş (€)</label>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    step={500}
                    value={transferWage}
                    onChange={(e) => setTransferWage(Math.max(0, Number(e.target.value)))}
                    className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-3 font-mono font-bold text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Sözleşme Bitişi</label>
                  <input
                    type="date"
                    value={transferContractEnd}
                    onChange={(e) => setTransferContractEnd(e.target.value)}
                    className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-3 font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-emerald-300 mb-1">Bonservis Bedeli (€)</label>
                  <input
                    type="number"
                    min={0}
                    max={500000000}
                    step={500000}
                    value={transferFee}
                    onChange={(e) => setTransferFee(Math.max(0, Number(e.target.value)))}
                    className="w-full h-9 bg-slate-950 border border-emerald-700/60 rounded-lg px-3 font-mono font-bold text-emerald-300 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {transferMode === 'editor_loan' && (
              <div className="p-2.5 rounded-lg bg-sky-950/30 border border-sky-800/50 text-[11px] text-sky-200/90 leading-relaxed">
                <strong>Resmi Kiralık Gönderme nasıl çalışır?</strong> Oyuncunun ana kulübündeki sözleşmesi ve maaşı korunur; hedef kulübe <strong>gerçek oyun içi kiralık (on_loan)</strong> olarak gönderilir. Football Manager içinde kiralık görünür, kira sonunda otomatik döner veya <strong>Kiralık Merkezi</strong>’nden tek tıkla anında geri çağrılabilir.
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                disabled={isTransferring || isSaving || !selectedTargetClub || player.has_editable_contract === false}
                onClick={() => handleTransferSubmit()}
                className={`h-10 px-5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-lg transition disabled:opacity-40 disabled:cursor-not-allowed ${
                  transferMode === 'editor_loan'
                    ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                    : transferMode === 'swap'
                    ? 'bg-purple-500 hover:bg-purple-400 text-white'
                    : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                }`}
              >
                {isTransferring ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Transfer Paketleniyor...</span>
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>
                      {transferMode === 'editor_loan'
                        ? (selectedTargetClub ? `${selectedTargetClub.club_name} kulübüne kiralık gönder` : 'Kiralık Gönder & Takibe Al')
                        : transferMode === 'swap'
                        ? '1’e 1 Takası Uygula'
                        : 'Kalıcı Transferi Uygula'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Official Loan Offer Magnet Card */}
          <div className="bg-slate-850 border border-amber-800/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-bold text-amber-300 text-xs">
                <Target className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Resmi Kiralık Teklifi Mıknatısı (Oyun İçi Kiralık İstiyorsanız)</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Oyuncuyu oyun içi resmi kiralık sözleşmesiyle göndermek istiyorsanız tek tıkla maaşı <strong>€250</strong>, kondisyon ve maç keskinliğini <strong>%100</strong>, kadro statüsünü <strong>İhtiyaç Fazlası</strong> yapar. Oyunu açınca "Kulüplere Öner" dediğinizde AI kulüpler hemen kiralık teklifi gönderir.
              </p>
            </div>
            <button
              type="button"
              disabled={isTransferring || isSaving || player.has_editable_contract === false}
              onClick={handleLoanMagnet}
              className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 transition"
            >
              <Target className="w-3.5 h-3.5" />
              <span>🎯 Resmi Kiralık Teklifi Mıknatısı Uygula</span>
            </button>
          </div>
        </div>
      )}

      {/* SUBTAB CONTRAT & CLAUSES */}
      {subTab === 'contract' && (
        <div className="space-y-4">
          {player.has_editable_contract === false ? (
            <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-700/60 text-amber-200">
              Bu oyuncunun kayıt dosyasında düzenlenebilir aktif bir kulüp sözleşmesi bulunamadı (serbest/emekli veya geçersiz kayıt).
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Contract Core Details */}
              <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-cyan-300 border-b border-slate-800 pb-2 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Sözleşme Detayları ({player.club_name})</span>
                </h4>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Haftalık Maaş (€)</label>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    step={500}
                    value={wage}
                    onChange={(e) => setWage(Math.max(0, Number(e.target.value)))}
                    className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-3 font-mono font-bold text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Başlangıç Tarihi</label>
                    <input
                      type="date"
                      value={contractStart}
                      onChange={(e) => setContractStart(e.target.value)}
                      className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-3 font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Bitiş Tarihi</label>
                    <input
                      type="date"
                      value={contractEnd}
                      onChange={(e) => setContractEnd(e.target.value)}
                      className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-3 font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Maaş €1.000 Yap', fn: () => setWage(1000) },
                    {
                      label: '+1 Yıl',
                      fn: () => {
                        const d = new Date(contractEnd || '2035-06-30');
                        if (!isNaN(d.getTime())) {
                          d.setFullYear(d.getFullYear() + 1);
                          setContractEnd(d.toISOString().slice(0, 10));
                        }
                      },
                    },
                    {
                      label: '+3 Yıl',
                      fn: () => {
                        const d = new Date(contractEnd || '2035-06-30');
                        if (!isNaN(d.getTime())) {
                          d.setFullYear(d.getFullYear() + 3);
                          setContractEnd(d.toISOString().slice(0, 10));
                        }
                      },
                    },
                    {
                      label: '+5 Yıl',
                      fn: () => {
                        const d = new Date(contractEnd || '2035-06-30');
                        if (!isNaN(d.getTime())) {
                          d.setFullYear(d.getFullYear() + 5);
                          setContractEnd(d.toISOString().slice(0, 10));
                        }
                      },
                    },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={b.fn}
                      className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-medium transition"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Kadro Statüsü</label>
                    <select
                      value={squadStatus ?? ''}
                      onChange={(e) =>
                        setSquadStatus(e.target.value ? Number(e.target.value) : null)
                      }
                      className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-2.5 text-slate-100 focus:outline-none focus:border-cyan-500"
                    >
                      {SQUAD_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value} className="bg-slate-900">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Sözleşme Türü</label>
                    <select
                      value={contractType ?? ''}
                      onChange={(e) =>
                        setContractType(e.target.value ? Number(e.target.value) : null)
                      }
                      className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-2.5 text-slate-100 focus:outline-none focus:border-cyan-500"
                    >
                      {CONTRACT_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value} className="bg-slate-900">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Clauses Editor */}
              <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 gap-2">
                  <h4 className="text-xs font-bold text-amber-300">
                    Sözleşme Maddeleri ({clauses.length})
                  </h4>
                  {clauses.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyQuickReleaseClause(0)}
                        className="px-2 py-1 rounded bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700/70 text-emerald-300 text-[10px] font-bold transition"
                      >
                        🔓 €0 Serbest Kalma
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickReleaseClause(500_000_000)}
                        className="px-2 py-1 rounded bg-amber-950/70 hover:bg-amber-900 border border-amber-700/70 text-amber-300 text-[10px] font-bold transition"
                      >
                        🛡️ €500M Serbest Kalma
                      </button>
                    </div>
                  )}
                </div>

                {clauses.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-[11px] leading-relaxed">
                    Bu sözleşmede tanımlı özel madde (serbest kalma bedeli, maç başı prim vb.) bulunmuyor. Sabit kayıt yapısı nedeniyle sadece mevcut maddeler güncellenebilir.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[290px] overflow-y-auto pr-1">
                    {clauses.map((cl, idx) => {
                      const isParamOnly = PARAM_ONLY_KINDS.has(cl.kind);
                      const hasKindOption = CLAUSE_KIND_OPTIONS.some((o) => o.value === cl.kind);
                      return (
                        <div
                          key={cl.index}
                          className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-slate-500 shrink-0">
                              #{cl.index + 1}
                            </span>
                            <select
                              value={cl.kind}
                              onChange={(e) => {
                                const newKind = Number(e.target.value);
                                setClauses((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, kind: newKind } : item
                                  )
                                );
                              }}
                              className="flex-1 h-8 bg-slate-950 border border-slate-700 rounded-lg px-2 text-slate-100 text-[11px] focus:outline-none focus:border-cyan-500"
                            >
                              {!hasKindOption && (
                                <option value={cl.kind} className="bg-slate-900">
                                  {cl.kind_label || `Madde #${cl.kind}`}
                                </option>
                              )}
                              {CLAUSE_KIND_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value} className="bg-slate-900">
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {isParamOnly ? (
                              <div className="col-span-2">
                                <label className="block text-[10px] text-slate-400 mb-0.5">
                                  Parametre ({cl.kind === 0x0f ? '%' : 'Yıl / Değer'})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100000}
                                  value={cl.parameter ?? 0}
                                  onChange={(e) => {
                                    const val = Math.max(0, Number(e.target.value));
                                    setClauses((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, parameter: val } : item
                                      )
                                    );
                                  }}
                                  className="w-full h-8 bg-slate-950 border border-slate-700 rounded-lg px-2.5 font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                                />
                              </div>
                            ) : (
                              <>
                                <div>
                                  <label className="block text-[10px] text-slate-400 mb-0.5">
                                    Bedel (€)
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={2000000000}
                                    step={50000}
                                    value={cl.value ?? 0}
                                    onChange={(e) => {
                                      const val = Math.max(0, Number(e.target.value));
                                      setClauses((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, value: val } : item
                                        )
                                      );
                                    }}
                                    className="w-full h-8 bg-slate-950 border border-slate-700 rounded-lg px-2.5 font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-400 mb-0.5">
                                    Parametre (Maç/Gol vb.)
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={10000}
                                    value={cl.parameter ?? 0}
                                    onChange={(e) => {
                                      const val = Math.max(0, Number(e.target.value));
                                      setClauses((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, parameter: val } : item
                                        )
                                      );
                                    }}
                                    className="w-full h-8 bg-slate-950 border border-slate-700 rounded-lg px-2.5 font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
                                  />
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 1: GENERAL, INJURY, CONTRACT, CLUB BALANCE */}
      {subTab === 'general' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Ability & Feet */}
          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-4">
            <h4 className="text-xs font-bold text-slate-200 border-b border-slate-800 pb-2">
              Yetenek (CA / PA) & Ayak Kullanımı
            </h4>

            {/* CA */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-300 font-semibold">Mevcut Yetenek (CA)</span>
                <div className="flex items-center gap-2 font-mono">
                  {ca !== player.ca && <span className="text-amber-400 text-[11px]">{player.ca} →</span>}
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={ca}
                    onChange={(e) => setCa(clamp(Number(e.target.value), 0, 200))}
                    className="w-16 h-7 bg-slate-950 border border-indigo-500/60 rounded text-center font-bold text-indigo-300"
                  />
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                value={ca}
                onChange={(e) => setCa(Number(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>

            {/* PA */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-300 font-semibold">Potansiyel Yetenek (PA)</span>
                <div className="flex items-center gap-2 font-mono">
                  {pa !== player.pa && <span className="text-amber-400 text-[11px]">{player.pa} →</span>}
                  <input
                    type="number"
                    min={-10}
                    max={200}
                    value={pa}
                    onChange={(e) => setPa(clamp(Number(e.target.value), -10, 200))}
                    className="w-16 h-7 bg-slate-950 border border-amber-500/60 rounded text-center font-bold text-amber-300"
                  />
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                value={Math.max(0, pa)}
                onChange={(e) => setPa(Number(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>

            {/* Left & Right Foot */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800/70">
              <div className="flex items-center justify-between bg-slate-900/70 p-2.5 rounded-lg">
                <span className="text-slate-300 font-medium">Sol Ayak</span>
                {renderNumberStepper(leftFoot, player.left_foot, setLeftFoot, 1, 20)}
              </div>
              <div className="flex items-center justify-between bg-slate-900/70 p-2.5 rounded-lg">
                <span className="text-slate-300 font-medium">Sağ Ayak</span>
                {renderNumberStepper(rightFoot, player.right_foot, setRightFoot, 1, 20)}
              </div>
            </div>
          </div>

          {/* Health, Fitness & Injury */}
          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-4">
            <h4 className="text-xs font-bold text-slate-200 border-b border-slate-800 pb-2">
              Sağlık, Kondisyon & Sakatlık Tedavisi
            </h4>

            {player.is_injured && player.active_injury ? (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-700/60 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-rose-300 flex items-center gap-1.5">
                    <HeartPulse className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Aktif Sakatlık: {player.active_injury.type_name}</span>
                  </div>
                  <div className="text-[11px] text-rose-200/80 mt-0.5">
                    Kalan süre: {player.active_injury.days_remaining_min}–{player.active_injury.days_remaining_max} gün
                    {player.active_injury.return_max ? ` (Dönüş: ${player.active_injury.return_max})` : ''}
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-lg bg-rose-900/60 border border-rose-500/60 shrink-0">
                  <input
                    type="checkbox"
                    checked={healInjury}
                    onChange={(e) => setHealInjury(e.target.checked)}
                    className="rounded accent-emerald-400"
                  />
                  <span className="font-bold text-white text-xs">1 Güne İndir</span>
                </label>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/50 text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Oyuncunun şu anda aktif bir sakatlığı bulunmuyor.</span>
              </div>
            )}

            {/* Condition */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-300 font-semibold">Kondisyon (%)</span>
                <span className="font-mono font-bold text-emerald-400">%{condition}</span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                value={condition}
                onChange={(e) => setCondition(Number(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>

            {/* Match Sharpness */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-300 font-semibold">Maç Keskinliği (%)</span>
                <span className="font-mono font-bold text-cyan-400">%{matchSharpness}</span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                value={matchSharpness}
                onChange={(e) => setMatchSharpness(Number(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>
          </div>

          {/* Contract */}
          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-200 border-b border-slate-800 pb-2">
              Sözleşme Bilgileri ({player.club_name})
            </h4>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Haftalık Maaş (€)</label>
                <input
                  type="number"
                  min={0}
                  max={10000000}
                  step={1000}
                  value={wage}
                  onChange={(e) => setWage(Math.max(0, Number(e.target.value)))}
                  className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-3 font-mono font-bold text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Sözleşme Bitiş Tarihi</label>
                <input
                  type="date"
                  value={contractEnd}
                  onChange={(e) => setContractEnd(e.target.value)}
                  className="w-full h-9 bg-slate-950 border border-slate-700 rounded-lg px-3 font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Maaş €1.000 Yap', fn: () => setWage(1000) },
                { label: '+1 Yıl Uzat', fn: () => {
                  if (!contractEnd) return;
                  const d = new Date(contractEnd);
                  if (!isNaN(d.getTime())) {
                    d.setFullYear(d.getFullYear() + 1);
                    setContractEnd(d.toISOString().slice(0, 10));
                  }
                }},
                { label: '+3 Yıl Uzat', fn: () => {
                  if (!contractEnd) return;
                  const d = new Date(contractEnd);
                  if (!isNaN(d.getTime())) {
                    d.setFullYear(d.getFullYear() + 3);
                    setContractEnd(d.toISOString().slice(0, 10));
                  }
                }},
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={b.fn}
                  className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-medium transition"
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Player's Club Balance */}
          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-200 border-b border-slate-800 pb-2 flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5 text-emerald-400" />
              <span>Kulüp Kasası ({player.club_name})</span>
            </h4>

            {clubBalance !== null && player.club_balance !== null && player.club_balance !== undefined ? (
              <>
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                    <span>Genel Kulüp Bakiyesi (€)</span>
                    <span className="font-mono">Mevcut: €{player.club_balance.toLocaleString()}</span>
                  </div>
                  <input
                    type="number"
                    step={1000000}
                    min={-500000000}
                    max={1999000000}
                    value={clubBalance}
                    onChange={(e) => setClubBalance(Number(e.target.value))}
                    className="w-full h-9 bg-slate-950 border border-emerald-700/60 rounded-lg px-3 font-mono font-bold text-emerald-300 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '+€50M Ekle', fn: () => setClubBalance((b) => Math.min(1999000000, (b ?? 0) + 50_000_000)) },
                    { label: '+€200M Ekle', fn: () => setClubBalance((b) => Math.min(1999000000, (b ?? 0) + 200_000_000)) },
                    { label: '€500M Yap', fn: () => setClubBalance(500_000_000) },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={b.fn}
                      className="px-2.5 py-1 rounded bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-800/60 text-emerald-300 text-[11px] font-semibold transition"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Bu kulüp için canlı kasa bakiyesi kaydı bulunmuyor (veya oyuncu kulüpsüz). Diğer kulüplerin kasasını üst menüdeki <strong>"Kulüp Kasası"</strong> butonundan düzenleyebilirsiniz.
              </p>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: TECHNICAL / GK, MENTAL, PHYSICAL ATTRIBUTES */}
      {subTab === 'attributes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Technical / GK */}
          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4">
            <h4 className="text-xs font-bold text-cyan-300 mb-3">
              {isGoalkeeper ? 'Kalecilik Özellikleri' : 'Teknik Özellikler'}
            </h4>
            <div className="space-y-1.5">
              {(isGoalkeeper ? GK_ATTRS : TECHNICAL_ATTRS).map((attr) => {
                const cur = attributes[attr.key] ?? 10;
                const base = player.attributes[attr.key] ?? 10;
                return (
                  <div
                    key={attr.key}
                    className="h-8 px-2.5 rounded-lg bg-slate-900/60 flex items-center justify-between"
                  >
                    <span className="text-slate-300 truncate mr-2">{attr.label}</span>
                    {renderNumberStepper(cur, base, (v) =>
                      setAttributes((prev) => ({ ...prev, [attr.key]: v }))
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mental */}
          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4">
            <h4 className="text-xs font-bold text-indigo-300 mb-3">
              Zihinsel Özellikler
            </h4>
            <div className="space-y-1.5">
              {MENTAL_ATTRS.map((attr) => {
                const cur = attributes[attr.key] ?? 10;
                const base = player.attributes[attr.key] ?? 10;
                return (
                  <div
                    key={attr.key}
                    className="h-8 px-2.5 rounded-lg bg-slate-900/60 flex items-center justify-between"
                  >
                    <span className="text-slate-300 truncate mr-2">{attr.label}</span>
                    {renderNumberStepper(cur, base, (v) =>
                      setAttributes((prev) => ({ ...prev, [attr.key]: v }))
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Physical */}
          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4">
            <h4 className="text-xs font-bold text-emerald-300 mb-3">
              Fiziksel Özellikler
            </h4>
            <div className="space-y-1.5">
              {PHYSICAL_ATTRS.map((attr) => {
                const cur = attributes[attr.key] ?? 10;
                const base = player.attributes[attr.key] ?? 10;
                return (
                  <div
                    key={attr.key}
                    className="h-8 px-2.5 rounded-lg bg-slate-900/60 flex items-center justify-between"
                  >
                    <span className="text-slate-300 truncate mr-2">{attr.label}</span>
                    {renderNumberStepper(cur, base, (v) =>
                      setAttributes((prev) => ({ ...prev, [attr.key]: v }))
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: HIDDEN & PERSONALITY */}
      {subTab === 'hidden_pers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-2.5">
            <h4 className="text-xs font-bold text-purple-300 mb-2">
              Gizli Özellikler (Hidden Attributes)
            </h4>
            {HIDDEN_ATTRS.map((h) => {
              const cur = hidden[h.key] ?? 10;
              const base = (player.hidden as unknown as Record<string, number>)[h.key] ?? 10;
              return (
                <div
                  key={h.key}
                  className="p-2.5 rounded-lg bg-slate-900/60 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-slate-200 font-semibold">{h.label}</div>
                    <div className="text-[10px] text-slate-500">{h.hint}</div>
                  </div>
                  {renderNumberStepper(cur, base, (v) =>
                    setHidden((prev) => ({ ...prev, [h.key]: v }))
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-2">
            <h4 className="text-xs font-bold text-cyan-300 mb-2">
              Kişilik Yapısı (Personality • 1-20)
            </h4>
            {PERSONALITY_ATTRS.map((pItem) => {
              const cur = personality[pItem.key] ?? 10;
              const base = (player.personality as unknown as Record<string, number>)[pItem.key] ?? 10;
              return (
                <div
                  key={pItem.key}
                  className="h-9 px-2.5 rounded-lg bg-slate-900/60 flex items-center justify-between gap-2"
                >
                  <span className="text-slate-300 truncate">{pItem.label}</span>
                  {renderNumberStepper(cur, base, (v) =>
                    setPersonality((prev) => ({ ...prev, [pItem.key]: v }))
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 4: 15 POSITIONS */}
      {subTab === 'positions' && (
        <div className="bg-slate-850 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-200">
              Mevki Yetkinlik Puanları (1 = Oynayamaz, 15 = Yeterli, 20 = Doğal Mevki)
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {POSITION_ITEMS.map((pos) => {
              const cur = Math.max(1, positions[pos.key] || 1);
              const base = Math.max(1, player.positions[pos.key] || 1);
              return (
                <div
                  key={pos.key}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                    cur >= 18
                      ? 'bg-emerald-950/30 border-emerald-700/60'
                      : cur >= 15
                      ? 'bg-cyan-950/30 border-cyan-800/50'
                      : 'bg-slate-900/60 border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 font-mono font-bold text-[10px] text-cyan-300">
                        {pos.code}
                      </span>
                      <span className="text-slate-200 font-medium truncate">{pos.label}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {renderNumberStepper(cur, base, (v) =>
                      setPositions((prev) => ({ ...prev, [pos.key]: v }))
                    )}
                    <button
                      type="button"
                      title="Doğal Mevki (20) Yap"
                      onClick={() => setPositions((prev) => ({ ...prev, [pos.key]: 20 }))}
                      className="px-1.5 h-6 rounded bg-emerald-900/60 hover:bg-emerald-600 text-emerald-200 hover:text-white text-[10px] font-bold transition"
                    >
                      20
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Save Mode & Save Action Bar */}
      <div className="bg-slate-850 border border-slate-700/80 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="button"
            onClick={() => setSaveMode('edited_copy')}
            className={`px-3 py-2 rounded-xl border text-left transition ${
              saveMode === 'edited_copy'
                ? 'bg-cyan-950/60 border-cyan-500 text-cyan-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="font-bold text-xs">Güvenli Kopya: "... (Edited).fm"</div>
            <div className="text-[10px] opacity-80">Orijinal kayda dokunmaz (Önerilen)</div>
          </button>

          <button
            type="button"
            onClick={() => setSaveMode('overwrite_backup')}
            className={`px-3 py-2 rounded-xl border text-left transition ${
              saveMode === 'overwrite_backup'
                ? 'bg-amber-950/60 border-amber-500 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="font-bold text-xs">Yedek Al & Üzerine Yaz</div>
            <div className="text-[10px] opacity-80">.fm.bak yedeği oluşturup mevcut kaydı yazar</div>
          </button>
        </div>

        <button
          type="button"
          disabled={isSaving || diffPayload.count === 0}
          onClick={handleSave}
          className="h-11 px-6 rounded-xl bg-cyan-400 hover:bg-cyan-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition shrink-0"
        >
          {isSaving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Kayıt Dosyası Yazılıyor (~2 sn)...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>
                {diffPayload.count > 0
                  ? `Değişiklikleri Kaydet (${diffPayload.count} Alan)`
                  : 'Değişiklik Yapılmadı'}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

