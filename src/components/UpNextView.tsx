import { Check, Plus, RefreshCw } from 'lucide-react';
import type { EpisodeData, TrackedShow } from '../types.ts';
import {
  formatAiredDate,
  formatEpisodeCode,
  getNextUpInfo,
} from '../utils/episodes.ts';
import { ShowPoster } from './ShowPoster.tsx';

interface UpNextViewProps {
  shows: TrackedShow[];
  now: Date;
  isRefreshing: boolean;
  onRefreshAll: () => void;
  onMarkEpisodeWatched: (show: TrackedShow, episode: EpisodeData) => void;
  onSelectShow: (tvmazeId: number) => void;
  onGoToAdd: () => void;
  onGoToUpcoming: () => void;
}

export function UpNextView({
  shows,
  now,
  isRefreshing,
  onRefreshAll,
  onMarkEpisodeWatched,
  onSelectShow,
  onGoToAdd,
  onGoToUpcoming,
}: UpNextViewProps) {
  const queue = shows
    .filter((show) => show.userStatus === 'watching' || show.userStatus === 'caught_up')
    .map((show) => {
      const next = getNextUpInfo(show, now);
      return next ? { show, ...next } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => Date.parse(b.show.updatedAt) - Date.parse(a.show.updatedAt));

  const totalReadyEpisodes = queue.reduce((sum, item) => sum + item.remainingAiredCount, 0);

  if (shows.length === 0) {
    return (
      <section className="px-4 pt-12 pb-8 flex flex-col items-center text-center">
        <h1 className="text-xl font-semibold tracking-tight text-[#111111] dark:text-[#F5F5F5]">
          No series tracked yet
        </h1>
        <p className="mt-2 max-w-xs text-sm text-[#666666] dark:text-[#999999] leading-relaxed">
          Search for the shows you watch, set your current episode, and keep track of every new release.
        </p>
        <button
          type="button"
          onClick={onGoToAdd}
          className="mt-6 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-sm font-medium inline-flex items-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add a Show
        </button>
      </section>
    );
  }

  return (
    <section className="px-4 pt-4 pb-6">
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E5E5E5] dark:border-[#262626]">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#111111] dark:text-[#F5F5F5]">
            Up Next
          </h1>
          <p className="text-xs text-[#666666] dark:text-[#999999] tabular-nums mt-0.5">
            {queue.length === 0
              ? 'All active shows caught up'
              : `${queue.length} ${queue.length === 1 ? 'show' : 'shows'} · ${totalReadyEpisodes} ${
                  totalReadyEpisodes === 1 ? 'episode' : 'episodes'
                } ready`}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshAll}
          disabled={isRefreshing}
          aria-label="Refresh schedules"
          className="min-h-[44px] px-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-xs font-medium text-[#111111] dark:text-[#F5F5F5] inline-flex items-center gap-1.5 hover:bg-[#F5F5F5] dark:hover:bg-[#1E1E1E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'Syncing' : 'Refresh'}</span>
        </button>
      </div>

      {queue.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-base font-medium text-[#111111] dark:text-[#F5F5F5]">
            You are caught up
          </p>
          <p className="mt-1.5 text-sm text-[#666666] dark:text-[#999999]">
            Every aired episode across your active shows has been watched.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGoToUpcoming}
              className="min-h-[44px] px-4 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-sm font-medium text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F5F5F5] dark:hover:bg-[#1E1E1E] transition-colors whitespace-nowrap shrink-0"
            >
              View Upcoming
            </button>
            <button
              type="button"
              onClick={onGoToAdd}
              className="min-h-[44px] px-4 rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              Add Show
            </button>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-[#E5E5E5] dark:divide-[#262626] bg-[#FFFFFF] dark:bg-[#141414] border-x border-b border-[#E5E5E5] dark:border-[#262626] rounded-b-lg">
          {queue.map(({ show, nextEpisode, remainingAiredCount }) => {
            const code = formatEpisodeCode(nextEpisode);
            const airedText = formatAiredDate(nextEpisode, now);
            const moreCount = remainingAiredCount - 1;

            return (
              <li key={show.tvmazeId} className="flex items-center gap-3 p-3.5">
                <button
                  type="button"
                  onClick={() => onSelectShow(show.tvmazeId)}
                  className="flex-1 min-w-0 flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5] rounded-md"
                >
                  <ShowPoster src={show.posterUrl} name={show.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">
                      {show.name}
                    </p>
                    <p className="mt-0.5 text-sm text-[#111111] dark:text-[#E5E5E5] truncate">
                      <span className="font-semibold tabular-nums mr-1.5">{code}</span>
                      <span className="text-[#444444] dark:text-[#CCCCCC]">{nextEpisode.name}</span>
                    </p>
                    <div className="mt-1 flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                      <span>{airedText}</span>
                      {nextEpisode.runtime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{nextEpisode.runtime}m</span>
                        </>
                      )}
                      {moreCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#111111] dark:text-[#E5E5E5] font-medium">
                            +{moreCount} more ready
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onMarkEpisodeWatched(show, nextEpisode)}
                  aria-label={`Mark ${show.name} ${code} as watched`}
                  title={`Mark ${code} watched`}
                  className="min-w-[44px] min-h-[44px] shrink-0 rounded-lg border border-[#111111] dark:border-[#F5F5F5] bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] flex items-center justify-center hover:opacity-85 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5]"
                >
                  <Check className="w-5 h-5 stroke-[2.25]" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
