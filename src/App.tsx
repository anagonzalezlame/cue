import { useCallback, useEffect, useRef, useState } from 'react';
import { Calendar, Layers, Play, Plus, Settings, X } from 'lucide-react';
import {
  type ActiveTab,
  type AuthUserSummary,
  type EpisodeData,
  type SearchShowResult,
  type ShowStatus,
  type ThemeMode,
  type TrackedShow,
} from './types.ts';
import { isFirebaseConfigured, logOut, signInWithGoogle, subscribeToAuth } from './lib/firebase.ts';
import { fetchShowWithEpisodes, type FetchedShowDetails } from './services/tvmaze.ts';
import {
  loadThemePreference,
  saveThemePreference,
  storageService,
} from './services/storage.ts';
import {
  formatEpisodeCode,
  isShowStale,
  reconcileAutoStatus,
} from './utils/episodes.ts';
import { UpNextView } from './components/UpNextView.tsx';
import { UpcomingView } from './components/UpcomingView.tsx';
import { LibraryView } from './components/LibraryView.tsx';
import { AddShowView } from './components/AddShowView.tsx';
import { ShowDetailSheet } from './components/ShowDetailSheet.tsx';
import { SetProgressSheet } from './components/SetProgressSheet.tsx';
import { SettingsSheet } from './components/SettingsSheet.tsx';

interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

const NAV_TABS: Array<{ id: ActiveTab; label: string; icon: typeof Play }> = [
  { id: 'up_next', label: 'Up Next', icon: Play },
  { id: 'upcoming', label: 'Upcoming', icon: Calendar },
  { id: 'library', label: 'Library', icon: Layers },
  { id: 'add', label: 'Add', icon: Plus },
];

export default function App() {
  const [shows, setShows] = useState<TrackedShow[]>(() => storageService.getLocalShows());
  const [activeTab, setActiveTab] = useState<ActiveTab>('up_next');
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [now, setNow] = useState<Date>(() => new Date());

  const [selectedShowId, setSelectedShowId] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Add & jump-to-progress sheet states
  const [addingShowId, setAddingShowId] = useState<number | null>(null);
  const [pendingAddShow, setPendingAddShow] = useState<FetchedShowDetails | null>(null);
  const [jumpProgressShowId, setJumpProgressShowId] = useState<number | null>(null);

  // Auth & Sync states
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncBanner, setSyncBanner] = useState<string | null>(null);
  const [isRefreshingAll, setIsRefreshingAll] = useState(false);
  const [refreshingShowId, setRefreshingShowId] = useState<number | null>(null);

  // Toast state
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showsRef = useRef<TrackedShow[]>(shows);
  showsRef.current = shows;
  const bgRefreshRanRef = useRef(false);

  const showToast = useCallback((next: ToastState) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(next);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  // Theme application
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveThemePreference(theme);
  }, [theme]);

  // Live 30s clock for countdowns & auto-transitioning newly aired episodes
  useEffect(() => {
    const interval = window.setInterval(() => {
      const currentNow = new Date();
      setNow(currentNow);
      setShows((prev) => {
        let changed = false;
        const next = prev.map((show) => {
          const reconciled = reconcileAutoStatus(show, currentNow);
          if (reconciled !== show.userStatus) {
            changed = true;
            return { ...show, userStatus: reconciled };
          }
          return show;
        });
        if (changed) {
          storageService.setLocalShows(next);
          return next;
        }
        return prev;
      });
    }, 30_000);

    return () => window.clearInterval(interval);
  }, []);

  const persistShowUpdate = useCallback(
    async (updatedShow: TrackedShow, nextShows: TrackedShow[]) => {
      setShows(nextShows);
      const res = await storageService.saveShow(updatedShow, nextShows);
      if (res.error) {
        setSyncBanner(res.error);
      }
    },
    [],
  );

  // Refresh a single show from TVMaze
  const refreshSingleShow = useCallback(
    async (target: TrackedShow, silent = false): Promise<TrackedShow | null> => {
      if (!silent) setRefreshingShowId(target.tvmazeId);
      try {
        const fetched = await fetchShowWithEpisodes(target.tvmazeId);
        const currentNow = new Date();
        const nowIso = currentNow.toISOString();

        const currentLatest =
          showsRef.current.find((s) => s.tvmazeId === target.tvmazeId) ?? target;

        const draft: TrackedShow = {
          ...currentLatest,
          name: fetched.name,
          posterUrl: fetched.posterUrl,
          network: fetched.network,
          tvmazeStatus: fetched.tvmazeStatus,
          episodes: fetched.episodes,
          lastSyncedAt: nowIso,
          updatedAt: nowIso,
        };
        const updatedShow: TrackedShow = {
          ...draft,
          userStatus: reconcileAutoStatus(draft, currentNow),
        };

        const nextShows = showsRef.current.map((s) =>
          s.tvmazeId === updatedShow.tvmazeId ? updatedShow : s,
        );
        await persistShowUpdate(updatedShow, nextShows);

        if (!silent) {
          showToast({ message: `Refreshed ${updatedShow.name}` });
        }
        return updatedShow;
      } catch (error) {
        console.error(`Failed to refresh show ${target.tvmazeId}:`, error);
        if (!silent) {
          showToast({ message: `Could not refresh ${target.name}. Try again later.` });
        }
        return null;
      } finally {
        if (!silent) setRefreshingShowId(null);
      }
    },
    [persistShowUpdate, showToast],
  );

  // Background refresh for shows stale > 12h
  const refreshStaleShowsInBackground = useCallback(
    async (list: TrackedShow[]) => {
      const currentNow = new Date();
      const staleShows = list.filter((s) => isShowStale(s, currentNow));
      if (staleShows.length === 0) return;

      for (const stale of staleShows) {
        await refreshSingleShow(stale, true);
        await new Promise((resolve) => window.setTimeout(resolve, 250));
      }
    },
    [refreshSingleShow],
  );

  // Manual Refresh All Schedules
  const handleRefreshAll = useCallback(async () => {
    const currentList = showsRef.current;
    if (currentList.length === 0 || isRefreshingAll) return;

    setIsRefreshingAll(true);
    let refreshedCount = 0;
    try {
      for (const show of currentList) {
        const result = await refreshSingleShow(show, true);
        if (result) refreshedCount += 1;
        await new Promise((resolve) => window.setTimeout(resolve, 200));
      }
      showToast({
        message:
          refreshedCount === currentList.length
            ? `Refreshed ${refreshedCount} ${refreshedCount === 1 ? 'show' : 'shows'}`
            : `Refreshed ${refreshedCount} of ${currentList.length} shows`,
      });
    } finally {
      setIsRefreshingAll(false);
    }
  }, [isRefreshingAll, refreshSingleShow, showToast]);

  // Subscribe to Firebase Auth & hydrate Cloud SQL / LocalStorage
  useEffect(() => {
    const unsubscribe = subscribeToAuth(async (firebaseUser) => {
      if (firebaseUser) {
        setAuthUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        });
        const loaded = await storageService.loadShows(true);
        const currentNow = new Date();
        const reconciled = loaded.shows.map((s) => ({
          ...s,
          userStatus: reconcileAutoStatus(s, currentNow),
        }));
        setShows(reconciled);
        storageService.setLocalShows(reconciled);
        setSyncBanner(loaded.warning ?? null);

        if (!bgRefreshRanRef.current) {
          bgRefreshRanRef.current = true;
          void refreshStaleShowsInBackground(reconciled);
        }
      } else {
        setAuthUser(null);
        const localShows = storageService.getLocalShows();
        const currentNow = new Date();
        const reconciled = localShows.map((s) => ({
          ...s,
          userStatus: reconcileAutoStatus(s, currentNow),
        }));
        setShows(reconciled);
        if (!bgRefreshRanRef.current) {
          bgRefreshRanRef.current = true;
          void refreshStaleShowsInBackground(reconciled);
        }
      }
    });

    return () => unsubscribe();
  }, [refreshStaleShowsInBackground]);

  const handleSignIn = async () => {
    if (!isFirebaseConfigured) {
      setAuthError('Cloud sync unavailable: configure Firebase environment variables.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      showToast({ message: 'Signed in and syncing watchlist' });
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError(null);
      } else {
        setAuthError('Unable to sign in right now. Please allow popups and try again.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await logOut();
      setSyncBanner(null);
      showToast({ message: 'Signed out. Watchlist remains cached locally.' });
    } catch {
      setAuthError('Unable to sign out right now.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Start Add Show flow: fetch full episodes from TVMaze, then open progress sheet
  const handleStartAddShow = async (result: SearchShowResult) => {
    setAddingShowId(result.tvmazeId);
    try {
      const details = await fetchShowWithEpisodes(result.tvmazeId);
      setPendingAddShow(details);
    } catch {
      showToast({ message: `Could not load episodes for ${result.name}.` });
    } finally {
      setAddingShowId(null);
    }
  };

  const handleConfirmAddShow = async (watchedEpisodeIds: number[]) => {
    if (!pendingAddShow) return;
    const currentNow = new Date();
    const nowIso = currentNow.toISOString();

    const draft: TrackedShow = {
      tvmazeId: pendingAddShow.tvmazeId,
      name: pendingAddShow.name,
      posterUrl: pendingAddShow.posterUrl,
      network: pendingAddShow.network,
      tvmazeStatus: pendingAddShow.tvmazeStatus,
      userStatus: 'watching',
      watchedEpisodeIds,
      episodes: pendingAddShow.episodes,
      lastSyncedAt: nowIso,
      updatedAt: nowIso,
    };

    const newShow: TrackedShow = {
      ...draft,
      userStatus: reconcileAutoStatus(draft, currentNow),
    };

    const withoutDup = showsRef.current.filter((s) => s.tvmazeId !== newShow.tvmazeId);
    const nextShows = [newShow, ...withoutDup];
    setPendingAddShow(null);
    await persistShowUpdate(newShow, nextShows);
    showToast({ message: `Added ${newShow.name}` });
  };

  // Mark next episode watched from Up Next (with Undo)
  const handleMarkEpisodeWatched = async (show: TrackedShow, episode: EpisodeData) => {
    const previousShow = show;
    const currentNow = new Date();
    const watchedEpisodeIds = Array.from(new Set([...show.watchedEpisodeIds, episode.id]));
    const draft: TrackedShow = {
      ...show,
      watchedEpisodeIds,
      updatedAt: currentNow.toISOString(),
    };
    const updatedShow: TrackedShow = {
      ...draft,
      userStatus: reconcileAutoStatus(draft, currentNow),
    };

    const nextShows = showsRef.current.map((s) =>
      s.tvmazeId === updatedShow.tvmazeId ? updatedShow : s,
    );
    await persistShowUpdate(updatedShow, nextShows);

    const code = formatEpisodeCode(episode);
    const becameCaughtUp =
      previousShow.userStatus !== 'caught_up' && updatedShow.userStatus === 'caught_up';

    showToast({
      message: becameCaughtUp
        ? `Marked ${code} watched · Caught up on ${show.name}`
        : `Marked ${show.name} ${code} watched`,
      undoLabel: 'Undo',
      onUndo: () => {
        const reverted = showsRef.current.map((s) =>
          s.tvmazeId === previousShow.tvmazeId ? previousShow : s,
        );
        void persistShowUpdate(previousShow, reverted);
        setToast(null);
      },
    });
  };

  // Toggle individual episode inside Show Detail
  const handleToggleEpisode = async (show: TrackedShow, episode: EpisodeData) => {
    const currentNow = new Date();
    const exists = show.watchedEpisodeIds.includes(episode.id);
    const watchedEpisodeIds = exists
      ? show.watchedEpisodeIds.filter((id) => id !== episode.id)
      : [...show.watchedEpisodeIds, episode.id];

    const draft: TrackedShow = {
      ...show,
      watchedEpisodeIds,
      updatedAt: currentNow.toISOString(),
    };
    const updatedShow: TrackedShow = {
      ...draft,
      userStatus: reconcileAutoStatus(draft, currentNow),
    };

    const nextShows = showsRef.current.map((s) =>
      s.tvmazeId === updatedShow.tvmazeId ? updatedShow : s,
    );
    await persistShowUpdate(updatedShow, nextShows);
  };

  // Batch mark / unmark entire season
  const handleToggleSeason = async (
    show: TrackedShow,
    seasonEpisodes: EpisodeData[],
    markWatched: boolean,
  ) => {
    const previousShow = show;
    const currentNow = new Date();
    const targetIds = new Set(seasonEpisodes.map((ep) => ep.id));

    const watchedEpisodeIds = markWatched
      ? Array.from(new Set([...show.watchedEpisodeIds, ...targetIds]))
      : show.watchedEpisodeIds.filter((id) => !targetIds.has(id));

    const draft: TrackedShow = {
      ...show,
      watchedEpisodeIds,
      updatedAt: currentNow.toISOString(),
    };
    const updatedShow: TrackedShow = {
      ...draft,
      userStatus: reconcileAutoStatus(draft, currentNow),
    };

    const nextShows = showsRef.current.map((s) =>
      s.tvmazeId === updatedShow.tvmazeId ? updatedShow : s,
    );
    await persistShowUpdate(updatedShow, nextShows);

    const seasonNum = seasonEpisodes[0]?.season;
    showToast({
      message: markWatched
        ? `Marked Season ${seasonNum} watched`
        : `Unmarked Season ${seasonNum}`,
      undoLabel: 'Undo',
      onUndo: () => {
        const reverted = showsRef.current.map((s) =>
          s.tvmazeId === previousShow.tvmazeId ? previousShow : s,
        );
        void persistShowUpdate(previousShow, reverted);
        setToast(null);
      },
    });
  };

  const handleStatusChange = async (show: TrackedShow, userStatus: ShowStatus) => {
    const updatedShow: TrackedShow = {
      ...show,
      userStatus,
      updatedAt: new Date().toISOString(),
    };
    const nextShows = showsRef.current.map((s) =>
      s.tvmazeId === updatedShow.tvmazeId ? updatedShow : s,
    );
    await persistShowUpdate(updatedShow, nextShows);
  };

  const handleConfirmJumpProgress = async (watchedEpisodeIds: number[]) => {
    if (jumpProgressShowId === null) return;
    const target = showsRef.current.find((s) => s.tvmazeId === jumpProgressShowId);
    if (!target) {
      setJumpProgressShowId(null);
      return;
    }

    const currentNow = new Date();
    const draft: TrackedShow = {
      ...target,
      watchedEpisodeIds,
      updatedAt: currentNow.toISOString(),
    };
    const updatedShow: TrackedShow = {
      ...draft,
      userStatus: reconcileAutoStatus(draft, currentNow),
    };

    setJumpProgressShowId(null);
    const nextShows = showsRef.current.map((s) =>
      s.tvmazeId === updatedShow.tvmazeId ? updatedShow : s,
    );
    await persistShowUpdate(updatedShow, nextShows);
    showToast({ message: `Updated progress for ${updatedShow.name}` });
  };

  const handleRemoveShow = async (show: TrackedShow) => {
    const removedShow = show;
    const remaining = showsRef.current.filter((s) => s.tvmazeId !== show.tvmazeId);
    setSelectedShowId(null);
    setShows(remaining);
    const res = await storageService.removeShow(show.tvmazeId, remaining);
    if (res.error) {
      setSyncBanner(res.error);
    }

    showToast({
      message: `Removed ${removedShow.name}`,
      undoLabel: 'Undo',
      onUndo: () => {
        const restored = [removedShow, ...showsRef.current];
        void persistShowUpdate(removedShow, restored);
        setToast(null);
      },
    });
  };

  const selectedShow = shows.find((s) => s.tvmazeId === selectedShowId) ?? null;
  const jumpProgressShow = shows.find((s) => s.tvmazeId === jumpProgressShowId) ?? null;

  return (
    <div className="min-h-dvh bg-[#FAFAFA] text-[#111111] dark:bg-[#0A0A0A] dark:text-[#F5F5F5]">
      {/* Compact Sticky Top Bar (52px) */}
      <header className="sticky top-0 z-30 h-[52px] border-b border-[#E5E5E5] dark:border-[#262626] bg-[#FAFAFA]/95 dark:bg-[#0A0A0A]/95 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('up_next')}
            className="text-base font-bold tracking-tight text-[#111111] dark:text-[#F5F5F5] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5] rounded"
          >
            Cue
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg text-[#111111] dark:text-[#F5F5F5] hover:bg-[#EFEFEF] dark:hover:bg-[#1C1C1C] transition-colors focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5]"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Centered Content Column */}
      <main className="max-w-2xl mx-auto pb-24">
        {syncBanner && (
          <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] flex items-center justify-between gap-3">
            <p className="text-xs text-[#666666] dark:text-[#999999]">{syncBanner}</p>
            <button
              type="button"
              onClick={() => setSyncBanner(null)}
              aria-label="Dismiss notice"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'up_next' && (
          <UpNextView
            shows={shows}
            now={now}
            isRefreshing={isRefreshingAll}
            onRefreshAll={handleRefreshAll}
            onMarkEpisodeWatched={handleMarkEpisodeWatched}
            onSelectShow={setSelectedShowId}
            onGoToAdd={() => setActiveTab('add')}
            onGoToUpcoming={() => setActiveTab('upcoming')}
          />
        )}

        {activeTab === 'upcoming' && (
          <UpcomingView
            shows={shows}
            now={now}
            isRefreshing={isRefreshingAll}
            onRefreshAll={handleRefreshAll}
            onSelectShow={setSelectedShowId}
            onGoToAdd={() => setActiveTab('add')}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            shows={shows}
            now={now}
            onSelectShow={setSelectedShowId}
            onGoToAdd={() => setActiveTab('add')}
          />
        )}

        {activeTab === 'add' && (
          <AddShowView
            trackedShows={shows}
            addingShowId={addingShowId}
            onAddShow={handleStartAddShow}
            onSelectTrackedShow={setSelectedShowId}
          />
        )}
      </main>

      {/* Monochrome Undo Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[72px] inset-x-0 z-40 px-4 pointer-events-none"
        >
          <div className="max-w-2xl mx-auto flex justify-center">
            <div className="pointer-events-auto w-full sm:w-auto sm:min-w-[300px] max-w-md px-4 py-2 rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] border border-[#111111] dark:border-[#F5F5F5] flex items-center justify-between gap-4 animate-sheet-up">
              <span className="text-xs font-medium truncate">{toast.message}</span>
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={toast.onUndo}
                  className="min-h-[44px] -my-2 -mr-1 px-2 text-xs font-semibold underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  {toast.undoLabel || 'Undo'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar (60px) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF]/95 dark:bg-[#141414]/95 backdrop-blur-sm pb-safe"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-4 h-[60px]">
          {NAV_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5] ${
                  active
                    ? 'text-[#111111] dark:text-[#F5F5F5]'
                    : 'text-[#888888] dark:text-[#666666] hover:text-[#111111] dark:hover:text-[#CCCCCC]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span
                  className={`text-[11px] leading-none whitespace-nowrap ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Show Detail Sheet */}
      <ShowDetailSheet
        show={selectedShow}
        now={now}
        isRefreshing={refreshingShowId === selectedShow?.tvmazeId}
        onClose={() => setSelectedShowId(null)}
        onRefreshShow={(show) => void refreshSingleShow(show, false)}
        onStatusChange={handleStatusChange}
        onToggleEpisode={handleToggleEpisode}
        onToggleSeason={handleToggleSeason}
        onOpenJumpProgress={(show) => setJumpProgressShowId(show.tvmazeId)}
        onRemoveShow={handleRemoveShow}
      />

      {/* Starting Progress Sheet (when adding a show) */}
      <SetProgressSheet
        open={Boolean(pendingAddShow)}
        mode="add"
        showName={pendingAddShow?.name ?? ''}
        episodes={pendingAddShow?.episodes ?? []}
        initialWatchedIds={[]}
        now={now}
        onClose={() => setPendingAddShow(null)}
        onConfirm={handleConfirmAddShow}
      />

      {/* Jump-to-Episode Progress Sheet (from Show Detail) */}
      <SetProgressSheet
        open={Boolean(jumpProgressShow)}
        mode="edit"
        showName={jumpProgressShow?.name ?? ''}
        episodes={jumpProgressShow?.episodes ?? []}
        initialWatchedIds={jumpProgressShow?.watchedEpisodeIds ?? []}
        now={now}
        onClose={() => setJumpProgressShowId(null)}
        onConfirm={handleConfirmJumpProgress}
      />

      {/* Settings Sheet */}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onThemeChange={setTheme}
        isCloudSyncAvailable={isFirebaseConfigured}
        authUser={authUser}
        authLoading={authLoading}
        authError={authError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        showCount={shows.length}
        isRefreshing={isRefreshingAll}
        onRefreshAll={handleRefreshAll}
      />
    </div>
  );
}
