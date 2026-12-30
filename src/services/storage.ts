import { auth, authFetch, isFirebaseConfigured } from '../lib/firebase.ts';
import type { ThemeMode, TrackedShow } from '../types.ts';

const SHOWS_STORAGE_KEY = 'cue.tracked_shows.v1';
const THEME_STORAGE_KEY = 'cue.theme.v1';

function readLocalShows(): TrackedShow[] {
  try {
    const raw = window.localStorage.getItem(SHOWS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TrackedShow =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.tvmazeId === 'number' &&
        typeof item.name === 'string' &&
        Array.isArray(item.episodes) &&
        Array.isArray(item.watchedEpisodeIds),
    );
  } catch {
    return [];
  }
}

function writeLocalShows(shows: TrackedShow[]): void {
  try {
    window.localStorage.setItem(SHOWS_STORAGE_KEY, JSON.stringify(shows));
  } catch (error) {
    console.warn('Unable to write shows to localStorage:', error);
  }
}

export function loadThemePreference(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function saveThemePreference(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

async function fetchCloudShows(): Promise<TrackedShow[]> {
  const response = await authFetch('/api/shows');
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to load shows from cloud.');
  }
  const data = (await response.json()) as { shows: TrackedShow[] };
  return Array.isArray(data.shows) ? data.shows : [];
}

async function upsertCloudShow(show: TrackedShow): Promise<TrackedShow> {
  const response = await authFetch(`/api/shows/${show.tvmazeId}`, {
    method: 'PUT',
    body: JSON.stringify(show),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save show to cloud.');
  }
  const data = (await response.json()) as { show: TrackedShow };
  return data.show;
}

async function mergeCloudShows(localShows: TrackedShow[]): Promise<TrackedShow[]> {
  const response = await authFetch('/api/shows/bulk', {
    method: 'POST',
    body: JSON.stringify({ shows: localShows }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to merge shows with cloud.');
  }
  const data = (await response.json()) as { shows: TrackedShow[] };
  return Array.isArray(data.shows) ? data.shows : [];
}

async function deleteCloudShow(tvmazeId: number): Promise<void> {
  const response = await authFetch(`/api/shows/${tvmazeId}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to remove show from cloud.');
  }
}

export interface StorageLoadResult {
  shows: TrackedShow[];
  source: 'cloud' | 'local';
  warning?: string;
}

export const storageService = {
  getLocalShows(): TrackedShow[] {
    return readLocalShows();
  },

  setLocalShows(shows: TrackedShow[]): void {
    writeLocalShows(shows);
  },

  async loadShows(mergeLocalIfSignedIn = false): Promise<StorageLoadResult> {
    const localShows = readLocalShows();
    if (!isFirebaseConfigured || !auth) {
      return { shows: localShows, source: 'local' };
    }

    await auth.authStateReady();

    if (!auth.currentUser) {
      return { shows: localShows, source: 'local' };
    }

    try {
      const cloudShows =
        mergeLocalIfSignedIn && localShows.length > 0
          ? await mergeCloudShows(localShows)
          : await fetchCloudShows();
      writeLocalShows(cloudShows);
      return { shows: cloudShows, source: 'cloud' };
    } catch (error) {
      console.error('Cloud load failed, falling back to local cache:', error);
      return {
        shows: localShows,
        source: 'local',
        warning: 'Using local cache while cloud sync is unavailable.',
      };
    }
  },

  async saveShow(show: TrackedShow, allShows: TrackedShow[]): Promise<{ synced: boolean; error?: string }> {
    writeLocalShows(allShows);
    if (!isFirebaseConfigured || !auth || !auth.currentUser) {
      return { synced: false };
    }

    try {
      await upsertCloudShow(show);
      return { synced: true };
    } catch (error) {
      console.error('Cloud saveShow failed:', error);
      return {
        synced: false,
        error: 'Saved locally. Cloud sync will retry when available.',
      };
    }
  },

  async removeShow(tvmazeId: number, remainingShows: TrackedShow[]): Promise<{ synced: boolean; error?: string }> {
    writeLocalShows(remainingShows);
    if (!isFirebaseConfigured || !auth || !auth.currentUser) {
      return { synced: false };
    }

    try {
      await deleteCloudShow(tvmazeId);
      return { synced: true };
    } catch (error) {
      console.error('Cloud removeShow failed:', error);
      return {
        synced: false,
        error: 'Removed locally. Could not reach cloud database.',
      };
    }
  },
};
