import type { EpisodeData, SearchShowResult } from '../types.ts';

const TVMAZE_BASE = 'https://api.tvmaze.com';

interface TVMazeImage {
  medium?: string | null;
  original?: string | null;
}

interface TVMazeNetwork {
  name?: string | null;
}

interface TVMazeEpisodeRaw {
  id: number;
  season: number;
  number: number | null;
  name?: string | null;
  airdate?: string | null;
  airstamp?: string | null;
  runtime?: number | null;
  summary?: string | null;
}

interface TVMazeShowRaw {
  id: number;
  name: string;
  image?: TVMazeImage | null;
  network?: TVMazeNetwork | null;
  webChannel?: TVMazeNetwork | null;
  status?: string | null;
  premiered?: string | null;
  summary?: string | null;
  genres?: string[] | null;
  _embedded?: {
    episodes?: TVMazeEpisodeRaw[];
  };
}

interface TVMazeSearchItemRaw {
  score: number;
  show: TVMazeShowRaw;
}

const NAMED_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
  '&lsquo;': '‘',
  '&rsquo;': '’',
  '&ldquo;': '“',
  '&rdquo;': '”',
};

/**
 * Safely strips all HTML tags and decodes entities to plain text.
 * Never injects raw HTML into the DOM.
 */
export function stripHtml(input: string | null | undefined): string | null {
  if (!input || typeof input !== 'string') return null;

  const withoutTags = input
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6])>/gi, ' ')
    .replace(/<[^>]*>/g, '');

  const decoded = withoutTags
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&[a-z0-9#]+;/gi, (entity) => NAMED_ENTITIES[entity.toLowerCase()] ?? entity);

  const cleaned = decoded.replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function sanitizeImageUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:') {
      parsed.protocol = 'https:';
    }
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeEpisode(raw: TVMazeEpisodeRaw): EpisodeData {
  return {
    id: raw.id,
    season: typeof raw.season === 'number' ? raw.season : 1,
    number: typeof raw.number === 'number' ? raw.number : null,
    name: raw.name?.trim() || (raw.number === null ? 'Special' : `Episode ${raw.number}`),
    airdate: raw.airdate && raw.airdate.trim() ? raw.airdate.trim() : null,
    airstamp: raw.airstamp && raw.airstamp.trim() ? raw.airstamp.trim() : null,
    runtime: typeof raw.runtime === 'number' ? raw.runtime : null,
    summary: stripHtml(raw.summary),
  };
}

export async function searchShows(
  query: string,
  signal?: AbortSignal,
): Promise<SearchShowResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const response = await fetch(
    `${TVMAZE_BASE}/search/shows?q=${encodeURIComponent(trimmed)}`,
    { signal },
  );

  if (!response.ok) {
    throw new Error(`TVMaze search failed (${response.status}).`);
  }

  const data = (await response.json()) as TVMazeSearchItemRaw[];
  if (!Array.isArray(data)) return [];

  return data.map(({ show }) => ({
    tvmazeId: show.id,
    name: show.name,
    posterUrl: sanitizeImageUrl(show.image?.medium ?? show.image?.original),
    network: show.network?.name ?? show.webChannel?.name ?? null,
    tvmazeStatus: show.status ?? 'Unknown',
    premiered: show.premiered ?? null,
    summary: stripHtml(show.summary),
    genres: Array.isArray(show.genres) ? show.genres : [],
  }));
}

export interface FetchedShowDetails {
  tvmazeId: number;
  name: string;
  posterUrl: string | null;
  network: string | null;
  tvmazeStatus: string;
  episodes: EpisodeData[];
}

export async function fetchShowWithEpisodes(
  tvmazeId: number,
  signal?: AbortSignal,
): Promise<FetchedShowDetails> {
  const response = await fetch(`${TVMAZE_BASE}/shows/${tvmazeId}?embed=episodes`, { signal });

  if (!response.ok) {
    throw new Error(`Unable to load show details (${response.status}).`);
  }

  const show = (await response.json()) as TVMazeShowRaw;
  const rawEpisodes = show._embedded?.episodes ?? [];

  const episodes = rawEpisodes.map(normalizeEpisode).sort((a, b) => {
    if (a.season !== b.season) return a.season - b.season;
    if (a.number === null && b.number === null) return a.id - b.id;
    if (a.number === null) return 1;
    if (b.number === null) return -1;
    return a.number - b.number;
  });

  return {
    tvmazeId: show.id,
    name: show.name,
    posterUrl: sanitizeImageUrl(show.image?.medium ?? show.image?.original),
    network: show.network?.name ?? show.webChannel?.name ?? null,
    tvmazeStatus: show.status ?? 'Unknown',
    episodes,
  };
}
