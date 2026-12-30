import { useMemo, useState } from 'react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import {
  ALL_SHOW_STATUSES,
  SHOW_STATUS_LABELS,
  type ShowStatus,
  type TrackedShow,
} from '../types.ts';
import { getShowProgressStats } from '../utils/episodes.ts';
import { ShowPoster } from './ShowPoster.tsx';

interface LibraryViewProps {
  shows: TrackedShow[];
  now: Date;
  onSelectShow: (tvmazeId: number) => void;
  onGoToAdd: () => void;
}

type FilterOption = 'all' | ShowStatus;
type SortOption = 'updated' | 'title' | 'progress';

export function LibraryView({ shows, now, onSelectShow, onGoToAdd }: LibraryViewProps) {
  const [filter, setFilter] = useState<FilterOption>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [query, setQuery] = useState('');

  const statusCounts = useMemo(() => {
    const counts: Record<FilterOption, number> = {
      all: shows.length,
      watching: 0,
      caught_up: 0,
      paused: 0,
      completed: 0,
      dropped: 0,
    };
    for (const show of shows) {
      counts[show.userStatus] += 1;
    }
    return counts;
  }, [shows]);

  const filteredShows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return shows
      .filter((show) => (filter === 'all' ? true : show.userStatus === filter))
      .filter((show) =>
        normalizedQuery
          ? show.name.toLowerCase().includes(normalizedQuery) ||
            (show.network ?? '').toLowerCase().includes(normalizedQuery)
          : true,
      )
      .sort((a, b) => {
        if (sortBy === 'title') return a.name.localeCompare(b.name);
        if (sortBy === 'progress') {
          const statA = getShowProgressStats(a, now).percentAired;
          const statB = getShowProgressStats(b, now).percentAired;
          return statB - statA || a.name.localeCompare(b.name);
        }
        return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      });
  }, [shows, filter, sortBy, query, now]);

  if (shows.length === 0) {
    return (
      <section className="px-4 pt-12 pb-8 flex flex-col items-center text-center">
        <h1 className="text-xl font-semibold tracking-tight text-[#111111] dark:text-[#F5F5F5]">
          Your library is empty
        </h1>
        <p className="mt-2 max-w-xs text-sm text-[#666666] dark:text-[#999999] leading-relaxed">
          Add TV shows to organize what you are watching, paused, or finished.
        </p>
        <button
          type="button"
          onClick={onGoToAdd}
          className="mt-6 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-sm font-medium inline-flex items-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add a Show
        </button>
      </section>
    );
  }

  return (
    <section className="px-4 pt-4 pb-6">
      <div className="flex items-center justify-between gap-3 pb-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#111111] dark:text-[#F5F5F5]">
            Library
          </h1>
          <p className="text-xs text-[#666666] dark:text-[#999999] tabular-nums mt-0.5">
            {shows.length} {shows.length === 1 ? 'series' : 'series'} tracked
          </p>
        </div>

        <label className="sr-only" htmlFor="library-sort">
          Sort library
        </label>
        <select
          id="library-sort"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="min-h-[44px] px-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-xs font-medium text-[#111111] dark:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5]"
        >
          <option value="updated">Recent</option>
          <option value="title">A–Z</option>
          <option value="progress">Progress</option>
        </select>
      </div>

      {/* Status segmented filters */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-2 -mx-4 px-4"
        role="tablist"
        aria-label="Filter by show status"
      >
        {(['all', ...ALL_SHOW_STATUSES] as FilterOption[]).map((option) => {
          const isActive = filter === option;
          const label = option === 'all' ? 'All' : SHOW_STATUS_LABELS[option];
          const count = statusCounts[option];

          return (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setFilter(option)}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                isActive
                  ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] dark:border-[#F5F5F5]'
                  : 'bg-[#FFFFFF] text-[#666666] border-[#E5E5E5] hover:text-[#111111] dark:bg-[#141414] dark:text-[#999999] dark:border-[#262626] dark:hover:text-[#F5F5F5]'
              }`}
            >
              {label} <span className="opacity-70 ml-1">{count}</span>
            </button>
          );
        })}
      </div>

      {shows.length >= 6 && (
        <div className="relative mt-2 mb-3">
          <Search className="w-4 h-4 text-[#666666] dark:text-[#999999] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter your shows..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-sm text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#999999] dark:placeholder:text-[#666666] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
          />
        </div>
      )}

      {filteredShows.length === 0 ? (
        <div className="py-10 text-center border border-[#E5E5E5] dark:border-[#262626] rounded-lg bg-[#FFFFFF] dark:bg-[#141414] mt-2">
          <p className="text-sm text-[#666666] dark:text-[#999999]">
            No shows match this filter.
          </p>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-[#E5E5E5] dark:divide-[#262626] bg-[#FFFFFF] dark:bg-[#141414] border border-[#E5E5E5] dark:border-[#262626] rounded-lg overflow-hidden">
          {filteredShows.map((show) => {
            const stats = getShowProgressStats(show, now);
            const denominator = stats.totalAired > 0 ? stats.totalAired : stats.totalRegular;
            const numerator = stats.totalAired > 0 ? stats.watchedAired : stats.watchedRegular;
            const percent =
              denominator > 0 ? Math.min(100, Math.round((numerator / denominator) * 100)) : 0;

            return (
              <li key={show.tvmazeId}>
                <button
                  type="button"
                  onClick={() => onSelectShow(show.tvmazeId)}
                  className="w-full min-h-[76px] flex items-center gap-3 p-3.5 text-left hover:bg-[#FAFAFA] dark:hover:bg-[#1A1A1A] transition-colors focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5]"
                >
                  <ShowPoster src={show.posterUrl} name={show.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">
                        {show.name}
                      </p>
                      <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums whitespace-nowrap shrink-0">
                        {numerator} / {denominator}
                      </span>
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#666666] dark:text-[#999999] truncate">
                      <span className="font-medium text-[#111111] dark:text-[#E5E5E5]">
                        {SHOW_STATUS_LABELS[show.userStatus]}
                      </span>
                      {show.network && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{show.network}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{show.tvmazeStatus}</span>
                    </div>

                    <div
                      className="mt-2 h-[3px] w-full bg-[#EAEAEA] dark:bg-[#262626] rounded-full overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-[#111111] dark:bg-[#F5F5F5] transition-[width] duration-200"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#999999] dark:text-[#666666] shrink-0" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
