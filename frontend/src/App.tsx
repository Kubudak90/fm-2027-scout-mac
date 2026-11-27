import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { PresetsBar } from './components/PresetsBar';
import { FilterSidebar } from './components/FilterSidebar';
import { PlayerTable } from './components/PlayerTable';
import { PlayerDetailModal } from './components/PlayerDetailModal';
import { SaveLoaderTab } from './components/SaveLoaderTab';
import {
  PlayerSummary,
  PlayerDetail,
  SaveFile,
  AppStatus,
  SearchFilters,
  ProjectionViewMode
} from './types/scout';

const DEFAULT_FILTERS: SearchFilters = {
  query: '',
  club: '',
  min_age: 14,
  max_age: 42,
  min_ca: 0,
  max_ca: 200,
  min_pa: 0,
  max_pa: 200,
  min_projected_ca: 0,
  position: '',
  role: '',
  min_role_rating: undefined,
  min_consistency: undefined,
  max_injury_proneness: undefined,
  min_important_matches: undefined,
  min_professionalism: undefined,
  injured_only: false,
  preset: undefined,
  sort_by: 'pa',
  sort_desc: true,
  page: 1,
  page_size: 50,
};

export const App: React.FC = () => {
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [saves, setSaves] = useState<SaveFile[]>([]);
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerDetail | null>(null);
  const [modalInitialMode, setModalInitialMode] = useState<ProjectionViewMode>('current');
  const [modalOpenEditor, setModalOpenEditor] = useState<boolean>(false);
  const [activeMainTab, setActiveMainTab] = useState<'scout' | 'saves'>('scout');
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showOnlyShortlist, setShowOnlyShortlist] = useState<boolean>(false);
  const [saveRevision, setSaveRevision] = useState<number>(0);
  const lastLoadedMtimeRef = useRef<number>(0);

  // Shortlist in LocalStorage
  const [shortlist, setShortlist] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('fm_scout_shortlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const saveShortlist = (updated: number[]) => {
    setShortlist(updated);
    try {
      localStorage.setItem('fm_scout_shortlist', JSON.stringify(updated));
    } catch {}
  };

  const isShortlisted = (uid: number) => shortlist.includes(uid);

  const toggleShortlist = (uid: number) => {
    if (isShortlisted(uid)) {
      saveShortlist(shortlist.filter((id) => id !== uid));
    } else {
      saveShortlist([...shortlist, uid]);
    }
  };

  const fetchSaves = useCallback(async () => {
    try {
      const res = await fetch('/api/saves');
      if (res.ok) {
        const data = await res.json();
        setSaves(data.saves || []);
      }
    } catch (e) {
      console.error('Saves fetch error:', e);
    }
  }, []);

  // Fetch status and detect newly loaded/reloaded save files
  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status');
      if (res.ok) {
        const data: AppStatus = await res.json();
        setStatus(data);

        const mtime = data.last_loaded_mtime || 0;
        if (data.save_loaded && mtime > 0 && mtime !== lastLoadedMtimeRef.current) {
          lastLoadedMtimeRef.current = mtime;
          fetchSaves();
          setSaveRevision((rev) => rev + 1);
        }
      }
    } catch (e) {
      console.error('Status fetch error:', e);
    }
  }, [fetchSaves]);

  // Search players across full database
  const executeSearch = useCallback(
    async (currentFilters: SearchFilters, shortlistOnly: boolean, shortlistUids: number[]) => {
      setIsLoading(true);
      try {
        const payload: SearchFilters = {
          ...currentFilters,
          uids: shortlistOnly ? shortlistUids : undefined,
        };
        const res = await fetch('/api/players/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const data = await res.json();
          setPlayers(data.players || []);
          setTotal(data.total || 0);
          setTotalPages(data.total_pages || 1);
        }
      } catch (e) {
        console.error('Search error:', e);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Initial load
  useEffect(() => {
    fetchStatus();
    fetchSaves();
  }, [fetchStatus, fetchSaves]);

  // Re-search when filters, shortlist mode, or loaded save revision changes
  useEffect(() => {
    if (!status?.save_loaded) return;
    executeSearch(filters, showOnlyShortlist, shortlist);
  }, [filters, showOnlyShortlist, shortlist, saveRevision, status?.save_loaded, executeSearch]);

  // Adaptive status polling (1.5s while save is loading at startup, 4s for Auto-Watch)
  useEffect(() => {
    const intervalMs = !status?.save_loaded || status?.is_loading ? 1500 : 4000;
    const timer = setInterval(() => {
      fetchStatus();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [status?.save_loaded, status?.is_loading, fetchStatus]);

  // Switch save file
  const handleSelectSave = async (filePath: string, switchToScout: boolean = false) => {
    setSelectionError(null);
    setIsLoading(true);
    try {
      const res = await fetch('/api/saves/load', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_path: filePath }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Kayıt dosyası yüklenemedi.');
      }
      await fetchStatus();
      await fetchSaves();
      if (switchToScout) {
        setActiveMainTab('scout');
      }
    } catch (e) {
      setSelectionError(e instanceof Error ? e.message : 'Kayıt yüklenemedi.');
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefreshAll = async () => {
    setSelectionError(null);
    await fetchStatus();
    await fetchSaves();
  };

  // Toggle Auto-Watch
  const handleToggleAutoWatch = async (enabled: boolean) => {
    try {
      const res = await fetch('/api/saves/auto-watch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      if (res.ok) {
        fetchStatus();
      }
    } catch (e) {
      console.error('Auto watch toggle error:', e);
    }
  };

  // Load single player details
  const handleSelectPlayer = async (
    uid: number,
    initialMode: ProjectionViewMode = 'current',
    openEditor: boolean = false
  ) => {
    try {
      setModalInitialMode(initialMode);
      setModalOpenEditor(openEditor);
      const res = await fetch(`/api/players/${uid}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedPlayer(data);
      }
    } catch (e) {
      console.error('Player detail fetch error:', e);
    }
  };

  // Filter modifications
  const handleFiltersChange = (updated: Partial<SearchFilters>) => {
    setFilters((prev) => ({ ...prev, ...updated }));
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const handleSelectPreset = (preset: string | undefined) => {
    setFilters((prev) => ({
      ...prev,
      preset,
      page: 1,
    }));
  };

  const handleToggleShortlistOnly = () => {
    setShowOnlyShortlist((prev) => !prev);
    setFilters((prev) => ({ ...prev, page: 1 }));
  };

  const handleSortChange = (field: string) => {
    setFilters((prev) => {
      if (prev.sort_by === field) {
        return { ...prev, sort_desc: !prev.sort_desc, page: 1 };
      }
      const defaultDesc = field !== 'name' && field !== 'age';
      return { ...prev, sort_by: field, sort_desc: defaultDesc, page: 1 };
    });
  };

  const effectiveLoading = isLoading || Boolean(status?.is_loading) || status === null;

  return (
    <div className="flex flex-col h-screen w-screen turf text-slate-100 overflow-hidden font-sans">
      {/* Top Header */}
      <Header
        status={status}
        saves={saves}
        activeMainTab={activeMainTab}
        onChangeMainTab={setActiveMainTab}
        onSelectSave={(p) => handleSelectSave(p, false).catch(() => {})}
        onToggleAutoWatch={handleToggleAutoWatch}
        shortlistCount={shortlist.length}
        showOnlyShortlist={showOnlyShortlist}
        onToggleShortlistOnly={() => {
          handleToggleShortlistOnly();
          setActiveMainTab('scout');
        }}
        onClubEdited={() => {
          handleRefreshAll();
          setSaveRevision((r) => r + 1);
        }}
        isLoading={effectiveLoading}
      />

      {(selectionError || status?.load_error) && (
        <div role="alert" className="bg-rose-950 text-rose-200 px-4 py-2 text-sm">
          {selectionError || status?.load_error}
          <button className="ml-3 underline" onClick={() => setActiveMainTab('saves')}>Kayıt seç</button>
        </div>
      )}

      {activeMainTab === 'saves' ? (
        <SaveLoaderTab
          status={status}
          saves={saves}
          isLoading={effectiveLoading}
          onSelectSave={handleSelectSave}
          onRefreshAll={handleRefreshAll}
          onSwitchToScout={() => setActiveMainTab('scout')}
          onToggleAutoWatch={handleToggleAutoWatch}
        />
      ) : (
        <>
          {/* Quick Presets Bar */}
          <PresetsBar
            activePreset={filters.preset}
            onSelectPreset={handleSelectPreset}
          />

          {/* Main Workspace: Filter Sidebar + Player Table */}
          <div className="flex flex-1 overflow-hidden">
            <FilterSidebar
              filters={filters}
              onChange={handleFiltersChange}
              onReset={handleResetFilters}
            />

            <PlayerTable
              players={players}
              total={total}
              page={filters.page}
              pageSize={filters.page_size}
              totalPages={totalPages}
              sortBy={filters.sort_by}
              sortDesc={filters.sort_desc}
              onSortChange={handleSortChange}
              onPageChange={(page) => handleFiltersChange({ page })}
              onPageSizeChange={(page_size) => handleFiltersChange({ page_size, page: 1 })}
              onSelectPlayer={handleSelectPlayer}
              isShortlisted={isShortlisted}
              onToggleShortlist={toggleShortlist}
              isLoading={effectiveLoading}
            />
          </div>
        </>
      )}

      {/* Player Detail Modal */}
      {selectedPlayer && (
        <PlayerDetailModal
          defaultLoanEnd={status?.save_info?.default_loan_end ?? ''}
          player={selectedPlayer}
          managedClub={status?.managed_club ?? null}
          initialViewMode={modalInitialMode}
          initialOpenEditor={modalOpenEditor}
          onClose={() => {
            setSelectedPlayer(null);
            setModalOpenEditor(false);
          }}
          isShortlisted={isShortlisted(selectedPlayer.uid)}
          onToggleShortlist={() => toggleShortlist(selectedPlayer.uid)}
          onPlayerUpdated={(updatedPlayer) => {
            setSelectedPlayer(updatedPlayer);
            handleRefreshAll();
            setSaveRevision((r) => r + 1);
          }}
        />
      )}
    </div>
  );
};
