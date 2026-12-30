import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { trackedShows, users } from './schema.ts';
import type { TrackedShow, ShowStatus } from '../types.ts';

const VALID_STATUSES = new Set<ShowStatus>([
  'watching',
  'caught_up',
  'paused',
  'completed',
  'dropped',
]);

function normalizeStatus(status: string): ShowStatus {
  if (VALID_STATUSES.has(status as ShowStatus)) {
    return status as ShowStatus;
  }
  return 'watching';
}

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to access user profile. Please try again later.', { cause: error });
  }
}

export async function getShowsForUser(uid: string): Promise<TrackedShow[]> {
  try {
    const rows = await db
      .select({
        tvmazeId: trackedShows.tvmazeId,
        name: trackedShows.name,
        posterUrl: trackedShows.posterUrl,
        network: trackedShows.network,
        tvmazeStatus: trackedShows.tvmazeStatus,
        userStatus: trackedShows.userStatus,
        watchedEpisodeIds: trackedShows.watchedEpisodeIds,
        episodes: trackedShows.episodes,
        lastSyncedAt: trackedShows.lastSyncedAt,
        updatedAt: trackedShows.updatedAt,
      })
      .from(trackedShows)
      .innerJoin(users, eq(trackedShows.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(trackedShows.updatedAt));

    return rows.map((row) => ({
      tvmazeId: row.tvmazeId,
      name: row.name,
      posterUrl: row.posterUrl ?? null,
      network: row.network ?? null,
      tvmazeStatus: row.tvmazeStatus,
      userStatus: normalizeStatus(row.userStatus),
      watchedEpisodeIds: Array.isArray(row.watchedEpisodeIds) ? row.watchedEpisodeIds : [],
      episodes: Array.isArray(row.episodes) ? row.episodes : [],
      lastSyncedAt: row.lastSyncedAt,
      updatedAt: row.updatedAt,
    }));
  } catch (error) {
    console.error('Database getShowsForUser failed:', error);
    throw new Error('Unable to load tracked shows. Please try again later.', { cause: error });
  }
}

export async function upsertShowForUser(
  uid: string,
  email: string,
  show: TrackedShow,
): Promise<TrackedShow> {
  try {
    const user = await getOrCreateUser(uid, email);
    const [row] = await db
      .insert(trackedShows)
      .values({
        userId: user.id,
        tvmazeId: show.tvmazeId,
        name: show.name,
        posterUrl: show.posterUrl,
        network: show.network,
        tvmazeStatus: show.tvmazeStatus,
        userStatus: normalizeStatus(show.userStatus),
        watchedEpisodeIds: show.watchedEpisodeIds,
        episodes: show.episodes,
        lastSyncedAt: show.lastSyncedAt,
        updatedAt: show.updatedAt,
      })
      .onConflictDoUpdate({
        target: [trackedShows.userId, trackedShows.tvmazeId],
        set: {
          name: show.name,
          posterUrl: show.posterUrl,
          network: show.network,
          tvmazeStatus: show.tvmazeStatus,
          userStatus: normalizeStatus(show.userStatus),
          watchedEpisodeIds: show.watchedEpisodeIds,
          episodes: show.episodes,
          lastSyncedAt: show.lastSyncedAt,
          updatedAt: show.updatedAt,
        },
      })
      .returning();

    return {
      tvmazeId: row.tvmazeId,
      name: row.name,
      posterUrl: row.posterUrl ?? null,
      network: row.network ?? null,
      tvmazeStatus: row.tvmazeStatus,
      userStatus: normalizeStatus(row.userStatus),
      watchedEpisodeIds: Array.isArray(row.watchedEpisodeIds) ? row.watchedEpisodeIds : [],
      episodes: Array.isArray(row.episodes) ? row.episodes : [],
      lastSyncedAt: row.lastSyncedAt,
      updatedAt: row.updatedAt,
    };
  } catch (error) {
    console.error('Database upsertShowForUser failed:', error);
    throw new Error('Unable to save show progress. Please try again later.', { cause: error });
  }
}

export async function bulkMergeShowsForUser(
  uid: string,
  email: string,
  incomingShows: TrackedShow[],
): Promise<TrackedShow[]> {
  try {
    const user = await getOrCreateUser(uid, email);
    const existing = await getShowsForUser(uid);
    const existingMap = new Map<number, TrackedShow>(existing.map((s) => [s.tvmazeId, s]));

    for (const incoming of incomingShows) {
      const current = existingMap.get(incoming.tvmazeId);
      // Keep whichever record has the newer updatedAt timestamp, merging watched IDs if close
      if (!current || incoming.updatedAt >= current.updatedAt) {
        const mergedWatched = current
          ? Array.from(new Set([...current.watchedEpisodeIds, ...incoming.watchedEpisodeIds]))
          : incoming.watchedEpisodeIds;

        await db
          .insert(trackedShows)
          .values({
            userId: user.id,
            tvmazeId: incoming.tvmazeId,
            name: incoming.name,
            posterUrl: incoming.posterUrl,
            network: incoming.network,
            tvmazeStatus: incoming.tvmazeStatus,
            userStatus: normalizeStatus(incoming.userStatus),
            watchedEpisodeIds: mergedWatched,
            episodes: incoming.episodes,
            lastSyncedAt: incoming.lastSyncedAt,
            updatedAt: incoming.updatedAt,
          })
          .onConflictDoUpdate({
            target: [trackedShows.userId, trackedShows.tvmazeId],
            set: {
              name: incoming.name,
              posterUrl: incoming.posterUrl,
              network: incoming.network,
              tvmazeStatus: incoming.tvmazeStatus,
              userStatus: normalizeStatus(incoming.userStatus),
              watchedEpisodeIds: mergedWatched,
              episodes: incoming.episodes,
              lastSyncedAt: incoming.lastSyncedAt,
              updatedAt: incoming.updatedAt,
            },
          });
      }
    }

    return await getShowsForUser(uid);
  } catch (error) {
    console.error('Database bulkMergeShowsForUser failed:', error);
    throw new Error('Unable to sync local shows to cloud. Please try again later.', {
      cause: error,
    });
  }
}

export async function deleteShowForUser(uid: string, tvmazeId: number): Promise<void> {
  try {
    const userRows = await db.select({ id: users.id }).from(users).where(eq(users.uid, uid));
    if (userRows.length === 0) return;

    await db
      .delete(trackedShows)
      .where(and(eq(trackedShows.userId, userRows[0].id), eq(trackedShows.tvmazeId, tvmazeId)));
  } catch (error) {
    console.error('Database deleteShowForUser failed:', error);
    throw new Error('Unable to delete show. Please try again later.', { cause: error });
  }
}
