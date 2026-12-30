import type { EpisodeData, ShowStatus, TrackedShow } from '../types.ts';

export const SYNC_STALE_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface EpisodeReleaseInfo {
  date: Date;
  hasTime: boolean;
}

const LOCAL_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Resolves an episode's release date safely in the user's local timezone.
 * - Uses `airstamp` (ISO 8601) when available.
 * - Falls back to local calendar parsing for `YYYY-MM-DD` `airdate` without UTC off-by-one bugs.
 */
export function getEpisodeReleaseInfo(episode: EpisodeData): EpisodeReleaseInfo | null {
  if (episode.airstamp) {
    const parsed = new Date(episode.airstamp);
    if (!Number.isNaN(parsed.getTime())) {
      return { date: parsed, hasTime: true };
    }
  }

  if (episode.airdate) {
    const match = LOCAL_DATE_REGEX.exec(episode.airdate.trim());
    if (match) {
      const year = Number.parseInt(match[1], 10);
      const month = Number.parseInt(match[2], 10);
      const day = Number.parseInt(match[3], 10);
      const localDate = new Date(year, month - 1, day, 0, 0, 0, 0);
      if (!Number.isNaN(localDate.getTime())) {
        return { date: localDate, hasTime: false };
      }
    }
  }

  return null;
}

export function isRegularEpisode(episode: EpisodeData): boolean {
  return episode.number !== null && typeof episode.number === 'number';
}

export function formatEpisodeCode(episode: EpisodeData): string {
  const s = String(episode.season).padStart(2, '0');
  if (episode.number === null) {
    return `S${s}·SP`;
  }
  const e = String(episode.number).padStart(2, '0');
  return `S${s}E${e}`;
}

export function isEpisodeAired(episode: EpisodeData, now: Date = new Date()): boolean {
  const release = getEpisodeReleaseInfo(episode);
  if (!release) return false;
  return release.date.getTime() <= now.getTime();
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function calendarDayDiff(target: Date, now: Date): number {
  const targetDay = startOfLocalDay(target).getTime();
  const today = startOfLocalDay(now).getTime();
  return Math.round((targetDay - today) / (24 * 60 * 60 * 1000));
}

export type UpcomingBucket = 'today' | 'this_week' | 'later';

export function getUpcomingBucket(
  episode: EpisodeData,
  now: Date = new Date(),
): UpcomingBucket | null {
  const release = getEpisodeReleaseInfo(episode);
  if (!release) return null;
  if (release.date.getTime() <= now.getTime()) return null;

  const dayDiff = calendarDayDiff(release.date, now);
  if (dayDiff <= 0) return 'today';
  if (dayDiff <= 7) return 'this_week';
  return 'later';
}

export function formatUpcomingRelease(episode: EpisodeData, now: Date = new Date()): string {
  const release = getEpisodeReleaseInfo(episode);
  if (!release) return 'TBA';

  const dayDiff = calendarDayDiff(release.date, now);
  const timePart = release.hasTime
    ? new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      }).format(release.date)
    : null;

  let datePart: string;
  if (dayDiff === 0) {
    datePart = 'Today';
  } else if (dayDiff === 1) {
    datePart = 'Tomorrow';
  } else if (release.date.getFullYear() === now.getFullYear()) {
    datePart = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(release.date);
  } else {
    datePart = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(release.date);
  }

  return timePart ? `${datePart} · ${timePart}` : datePart;
}

export function formatAiredDate(episode: EpisodeData, now: Date = new Date()): string {
  const release = getEpisodeReleaseInfo(episode);
  if (!release) return 'Date TBA';

  const dayDiff = calendarDayDiff(release.date, now);
  if (dayDiff === 0) return 'Aired today';
  if (dayDiff === -1) return 'Yesterday';

  const sameYear = release.date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(release.date);
}

export function formatCountdown(episode: EpisodeData, now: Date = new Date()): string | null {
  const release = getEpisodeReleaseInfo(episode);
  if (!release) return null;

  const diffMs = release.date.getTime() - now.getTime();
  if (diffMs <= 0) return null;

  if (!release.hasTime) {
    const days = calendarDayDiff(release.date, now);
    if (days <= 0) return 'Today';
    if (days === 1) return 'in 1d';
    return `in ${days}d`;
  }

  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60_000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days >= 7) {
    return `in ${days}d`;
  }
  if (days >= 1) {
    return hours > 0 ? `in ${days}d ${hours}h` : `in ${days}d`;
  }
  if (hours >= 1) {
    return minutes > 0 ? `in ${hours}h ${minutes}m` : `in ${hours}h`;
  }
  return `in ${minutes}m`;
}

export function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time';
  } catch {
    return 'Local Time';
  }
}

export interface NextUpInfo {
  nextEpisode: EpisodeData;
  remainingAiredCount: number;
}

export function getNextUpInfo(show: TrackedShow, now: Date = new Date()): NextUpInfo | null {
  const watchedSet = new Set(show.watchedEpisodeIds);
  const unwatchedAired = show.episodes.filter(
    (ep) => isRegularEpisode(ep) && isEpisodeAired(ep, now) && !watchedSet.has(ep.id),
  );

  if (unwatchedAired.length === 0) return null;
  return {
    nextEpisode: unwatchedAired[0],
    remainingAiredCount: unwatchedAired.length,
  };
}

export interface ShowProgressStats {
  watchedAired: number;
  totalAired: number;
  watchedRegular: number;
  totalRegular: number;
  percentAired: number;
}

export function getShowProgressStats(
  show: TrackedShow,
  now: Date = new Date(),
): ShowProgressStats {
  const watchedSet = new Set(show.watchedEpisodeIds);
  const regularEpisodes = show.episodes.filter(isRegularEpisode);
  const airedRegular = regularEpisodes.filter((ep) => isEpisodeAired(ep, now));

  const watchedAired = airedRegular.filter((ep) => watchedSet.has(ep.id)).length;
  const watchedRegular = regularEpisodes.filter((ep) => watchedSet.has(ep.id)).length;
  const percentAired =
    airedRegular.length > 0 ? Math.round((watchedAired / airedRegular.length) * 100) : 0;

  return {
    watchedAired,
    totalAired: airedRegular.length,
    watchedRegular,
    totalRegular: regularEpisodes.length,
    percentAired,
  };
}

/**
 * Automatically updates status between 'watching' and 'caught_up'
 * when all currently aired regular episodes are watched (or new ones air).
 * Preserves manual 'paused', 'completed', and 'dropped' statuses.
 */
export function reconcileAutoStatus(
  show: TrackedShow,
  now: Date = new Date(),
): ShowStatus {
  if (
    show.userStatus === 'paused' ||
    show.userStatus === 'dropped' ||
    show.userStatus === 'completed'
  ) {
    return show.userStatus;
  }

  const stats = getShowProgressStats(show, now);
  if (stats.totalAired === 0) {
    return 'caught_up';
  }
  return stats.watchedAired >= stats.totalAired ? 'caught_up' : 'watching';
}

export function isShowStale(show: TrackedShow, now: Date = new Date()): boolean {
  const syncedMs = Date.parse(show.lastSyncedAt);
  if (Number.isNaN(syncedMs)) return true;
  return now.getTime() - syncedMs > SYNC_STALE_MS;
}

export function formatRelativeSyncTime(iso: string, now: Date = new Date()): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return 'Never';
  const diffMin = Math.floor((now.getTime() - ms) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function getSeasonGroups(episodes: EpisodeData[]): Array<{
  season: number;
  regular: EpisodeData[];
  specials: EpisodeData[];
}> {
  const map = new Map<number, { regular: EpisodeData[]; specials: EpisodeData[] }>();

  for (const ep of episodes) {
    const group = map.get(ep.season) ?? { regular: [], specials: [] };
    if (isRegularEpisode(ep)) {
      group.regular.push(ep);
    } else {
      group.specials.push(ep);
    }
    map.set(ep.season, group);
  }

  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([season, group]) => ({
      season,
      regular: group.regular,
      specials: group.specials,
    }));
}
