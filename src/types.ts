export type ShowStatus = 'watching' | 'caught_up' | 'paused' | 'completed' | 'dropped';

export interface EpisodeData {
  id: number;
  season: number;
  number: number | null;
  name: string;
  airdate: string | null;
  airstamp: string | null;
  runtime: number | null;
  summary: string | null;
}

export interface TrackedShow {
  tvmazeId: number;
  name: string;
  posterUrl: string | null;
  network: string | null;
  tvmazeStatus: string; // e.g., "Running", "Ended", "To Be Determined"
  userStatus: ShowStatus;
  watchedEpisodeIds: number[];
  episodes: EpisodeData[];
  lastSyncedAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface SearchShowResult {
  tvmazeId: number;
  name: string;
  posterUrl: string | null;
  network: string | null;
  tvmazeStatus: string;
  premiered: string | null;
  summary: string | null;
  genres: string[];
}

export type ActiveTab = 'up_next' | 'upcoming' | 'library' | 'add';
export type ThemeMode = 'light' | 'dark';

export interface AuthUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export const SHOW_STATUS_LABELS: Record<ShowStatus, string> = {
  watching: 'Watching',
  caught_up: 'Caught Up',
  paused: 'Paused',
  completed: 'Completed',
  dropped: 'Dropped',
};

export const ALL_SHOW_STATUSES: ShowStatus[] = [
  'watching',
  'caught_up',
  'paused',
  'completed',
  'dropped',
];
