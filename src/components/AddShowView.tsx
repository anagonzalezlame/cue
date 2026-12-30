import { useEffect, useState } from 'react';
import { Check, Loader2, Plus, Search, X } from 'lucide-react';
import type { SearchShowResult, TrackedShow } from '../types.ts';
import { searchShows } from '../services/tvmaze.ts';
import { ShowPoster } from './ShowPoster.tsx';

interface AddShowViewProps {
  trackedShows: TrackedShow[];
  addingShowId: number | null;
  onAddShow: (result: SearchShowResult) => void;
  onSelectTrackedShow: (tvmazeId: number) => void;
}

const SUGGESTED_QUERIES = [
  'Severance',
  'The Bear',
  'Slow Horses',
  'The Last of Us',
  'Silo',
  'Andor',
];

export function AddShowView({
  trackedShows,
  addingShowId,
  onAddShow,
  onSelectTrackedShow,
}: AddShowViewProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchShowResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const trackedIds = new Set(trackedShows.map((s) => s.tvmazeId));

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      setLoading(false);
      setHasSearched(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const timer = window.setTimeout(async () => {
      try {
        const items = await searchShows(trimmed, controller.signal);
        setResults(items);
        setHasSearched(true);
      } catch (err: unknown) {
        if ((err as Error)?.name === 'AbortError') return;
        setError('Could not reach TVMaze right now. Please try again.');
        setResults([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <section className="px-4 pt-4 pb-6">
      <div className="pb-3">
        <h1 className="text-lg font-semibold tracking-tight text-[#111111] dark:text-[#F5F5F5]">
          Add a Show
        </h1>
        <p className="text-xs text-[#666666] dark:text-[#999999] mt-0.5">
          Search live TVMaze listings and set your starting episode
        </p>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-[#666666] dark:text-[#999999] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search TV series by title..."
          aria-label="Search TV series by title"
          autoComplete="off"
          className="w-full min-h-[48px] pl-10 pr-12 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-sm text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#999999] dark:placeholder:text-[#666666] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="min-w-[44px] min-h-[44px] absolute right-0.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!query.trim() && (
        <div className="mt-6">
          <p className="text-xs font-medium text-[#666666] dark:text-[#999999] mb-2.5">
            Quick searches
          </p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUERIES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="min-h-[44px] px-3.5 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-xs font-medium text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#F5F5F5] transition-colors whitespace-nowrap shrink-0"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 p-3.5 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] flex items-center justify-between gap-3">
          <p className="text-xs text-[#111111] dark:text-[#F5F5F5]">{error}</p>
          <button
            type="button"
            onClick={() => setQuery((prev) => `${prev} `)}
            className="min-h-[44px] px-3 rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="mt-4 divide-y divide-[#E5E5E5] dark:divide-[#262626] border border-[#E5E5E5] dark:border-[#262626] rounded-lg bg-[#FFFFFF] dark:bg-[#141414]">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-center gap-3 p-3.5 animate-pulse">
              <div className="w-12 h-[72px] rounded-md bg-[#EAEAEA] dark:bg-[#222222] shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/2 rounded bg-[#EAEAEA] dark:bg-[#222222]" />
                <div className="h-3 w-1/3 rounded bg-[#F0F0F0] dark:bg-[#1D1D1D]" />
                <div className="h-3 w-4/5 rounded bg-[#F0F0F0] dark:bg-[#1D1D1D]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && hasSearched && results.length === 0 && !error && (
        <div className="mt-6 py-10 text-center border border-[#E5E5E5] dark:border-[#262626] rounded-lg bg-[#FFFFFF] dark:bg-[#141414]">
          <p className="text-sm font-medium text-[#111111] dark:text-[#F5F5F5]">
            No shows found for “{query.trim()}”
          </p>
          <p className="mt-1 text-xs text-[#666666] dark:text-[#999999]">
            Check the spelling or try a shorter title.
          </p>
        </div>
      )}

      {!loading && results.length > 0 && (
        <ul className="mt-4 divide-y divide-[#E5E5E5] dark:divide-[#262626] bg-[#FFFFFF] dark:bg-[#141414] border border-[#E5E5E5] dark:border-[#262626] rounded-lg overflow-hidden">
          {results.map((result) => {
            const isTracked = trackedIds.has(result.tvmazeId);
            const isAdding = addingShowId === result.tvmazeId;
            const year = result.premiered ? result.premiered.slice(0, 4) : null;

            return (
              <li key={result.tvmazeId} className="flex items-start gap-3 p-3.5">
                <ShowPoster src={result.posterUrl} name={result.name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">
                    {result.name}
                  </p>
                  <div className="mt-0.5 flex items-center flex-wrap gap-x-1.5 text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                    {result.network && <span>{result.network}</span>}
                    {result.network && year && <span aria-hidden="true">·</span>}
                    {year && <span>{year}</span>}
                    {(result.network || year) && <span aria-hidden="true">·</span>}
                    <span>{result.tvmazeStatus}</span>
                  </div>
                  {result.summary && (
                    <p className="mt-1.5 text-xs text-[#666666] dark:text-[#999999] line-clamp-2 leading-relaxed">
                      {result.summary}
                    </p>
                  )}
                </div>

                {isTracked ? (
                  <button
                    type="button"
                    onClick={() => onSelectTrackedShow(result.tvmazeId)}
                    className="min-h-[44px] px-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#1A1A1A] text-xs font-medium text-[#111111] dark:text-[#F5F5F5] inline-flex items-center gap-1.5 hover:border-[#111111] dark:hover:border-[#F5F5F5] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Tracked</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={addingShowId !== null}
                    onClick={() => onAddShow(result)}
                    className="min-h-[44px] px-3.5 rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 active:scale-95 transition-all whitespace-nowrap shrink-0"
                  >
                    {isAdding ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span>{isAdding ? 'Loading' : 'Add'}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
