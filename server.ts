import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  bulkMergeShowsForUser,
  deleteShowForUser,
  getOrCreateUser,
  getShowsForUser,
  upsertShowForUser,
} from './src/db/shows.ts';
import type { EpisodeData, ShowStatus, TrackedShow } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_STATUSES = new Set<ShowStatus>([
  'watching',
  'caught_up',
  'paused',
  'completed',
  'dropped',
]);

function sanitizeHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function validateEpisode(raw: unknown): EpisodeData | null {
  if (!raw || typeof raw !== 'object') return null;
  const ep = raw as Record<string, unknown>;
  if (typeof ep.id !== 'number' || !Number.isInteger(ep.id) || ep.id <= 0) return null;
  if (typeof ep.season !== 'number' || !Number.isInteger(ep.season) || ep.season < 0) return null;
  if (
    ep.number !== null &&
    (typeof ep.number !== 'number' || !Number.isInteger(ep.number) || ep.number < 0)
  ) {
    return null;
  }
  if (typeof ep.name !== 'string') return null;

  return {
    id: ep.id,
    season: ep.season,
    number: ep.number,
    name: ep.name.slice(0, 300),
    airdate: typeof ep.airdate === 'string' ? ep.airdate.slice(0, 32) : null,
    airstamp: typeof ep.airstamp === 'string' ? ep.airstamp.slice(0, 64) : null,
    runtime: typeof ep.runtime === 'number' && Number.isFinite(ep.runtime) ? ep.runtime : null,
    summary: typeof ep.summary === 'string' ? ep.summary.slice(0, 4000) : null,
  };
}

function validateTrackedShow(raw: unknown): TrackedShow | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;

  if (typeof s.tvmazeId !== 'number' || !Number.isInteger(s.tvmazeId) || s.tvmazeId <= 0) {
    return null;
  }
  if (typeof s.name !== 'string' || !s.name.trim()) return null;
  if (typeof s.tvmazeStatus !== 'string') return null;
  if (typeof s.userStatus !== 'string' || !VALID_STATUSES.has(s.userStatus as ShowStatus)) {
    return null;
  }
  if (!Array.isArray(s.watchedEpisodeIds) || !Array.isArray(s.episodes)) {
    return null;
  }
  if (s.episodes.length > 3000) return null;

  const watchedEpisodeIds: number[] = [];
  for (const id of s.watchedEpisodeIds) {
    if (typeof id === 'number' && Number.isInteger(id) && id > 0) {
      watchedEpisodeIds.push(id);
    }
  }

  const episodes: EpisodeData[] = [];
  for (const epRaw of s.episodes) {
    const valid = validateEpisode(epRaw);
    if (valid) episodes.push(valid);
  }

  const nowIso = new Date().toISOString();
  const lastSyncedAt =
    typeof s.lastSyncedAt === 'string' && !Number.isNaN(Date.parse(s.lastSyncedAt))
      ? s.lastSyncedAt
      : nowIso;
  const updatedAt =
    typeof s.updatedAt === 'string' && !Number.isNaN(Date.parse(s.updatedAt))
      ? s.updatedAt
      : nowIso;

  return {
    tvmazeId: s.tvmazeId,
    name: s.name.trim().slice(0, 300),
    posterUrl: sanitizeHttpUrl(s.posterUrl),
    network: typeof s.network === 'string' && s.network.trim() ? s.network.trim().slice(0, 120) : null,
    tvmazeStatus: s.tvmazeStatus.slice(0, 64),
    userStatus: s.userStatus as ShowStatus,
    watchedEpisodeIds: Array.from(new Set(watchedEpisodeIds)),
    episodes,
    lastSyncedAt,
    updatedAt,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/shows', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      await getOrCreateUser(uid, email);
      const shows = await getShowsForUser(uid);
      res.json({ shows });
    } catch (error: unknown) {
      console.error('GET /api/shows failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to load shows.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/shows/:tvmazeId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const tvmazeId = Number.parseInt(req.params.tvmazeId, 10);
      if (!Number.isInteger(tvmazeId) || tvmazeId <= 0) {
        res.status(400).json({ error: 'Invalid show identifier.' });
        return;
      }

      const validated = validateTrackedShow(req.body);
      if (!validated || validated.tvmazeId !== tvmazeId) {
        res.status(400).json({ error: 'Invalid show payload.' });
        return;
      }

      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const saved = await upsertShowForUser(uid, email, validated);
      res.json({ show: saved });
    } catch (error: unknown) {
      console.error('PUT /api/shows/:tvmazeId failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to save show.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/shows/bulk', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rawShows = req.body?.shows;
      if (!Array.isArray(rawShows) || rawShows.length > 250) {
        res.status(400).json({ error: 'Invalid shows array.' });
        return;
      }

      const validatedShows: TrackedShow[] = [];
      for (const item of rawShows) {
        const valid = validateTrackedShow(item);
        if (valid) validatedShows.push(valid);
      }

      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const merged = await bulkMergeShowsForUser(uid, email, validatedShows);
      res.json({ shows: merged });
    } catch (error: unknown) {
      console.error('POST /api/shows/bulk failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to sync shows.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/shows/:tvmazeId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const tvmazeId = Number.parseInt(req.params.tvmazeId, 10);
      if (!Number.isInteger(tvmazeId) || tvmazeId <= 0) {
        res.status(400).json({ error: 'Invalid show identifier.' });
        return;
      }

      const uid = req.user!.uid;
      await deleteShowForUser(uid, tvmazeId);
      res.json({ ok: true });
    } catch (error: unknown) {
      console.error('DELETE /api/shows/:tvmazeId failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to remove show.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cue server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
