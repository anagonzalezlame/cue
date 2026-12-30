import { RefreshCw } from 'lucide-react';
import type { EpisodeData, TrackedShow } from '../types.ts';
import {
  formatCountdown,
  formatEpisodeCode,
  formatUpcomingRelease,
  getBrowserTimeZone,
  getEpisodeReleaseInfo,
  getUpcomingBucket,
  isRegularEpisode,
  type UpcomingBucket,
} from '../utils/episodes.ts';
import { ShowPoster } from './ShowPoster.tsx';

interface UpcomingViewProps {
  shows: TrackedShow[];
  now: Date;
  isRefreshing: boolean;
  onRefreshAll: () => void;
  onSelectShow: (tvmazeId: number) => void;
  onGoToAdd: () => void;
}

interface UpcomingItem {
  show: TrackedShow;
  episode: EpisodeData;
  releaseMs: number;
  bucket: UpcomingBucket;
}

const BUCKET_META: Array<{ key: UpcomingBucket; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'this_week', label: 'This Week' },
  { key: 'later', label: 'Later' },
];

export function UpcomingView({
  shows,
  now,
  isRefreshing,
  onRefreshAll,
  onSelectShow,
  onGoToAdd,
}: UpcomingViewProps) {
  const items: UpcomingItem[] = [];

  for (const show of shows) {
    if (show.userStatus === 'dropped') continue;

    for (const episode of show.episodes) {
      if (!isRegularEpisode(episode)) continue;
      const bucket = getUpcomingBucket(episode, now);
      if (!bucket) continue;
      const release = getEpisodeReleaseInfo(episode);
      if (!release) continue;

      items.push({
        show,
        episode,
        releaseMs: release.date.getTime(),
        bucket,
      });
    }
  }

  items.sort((a, b) => a.releaseMs - b.releaseMs);

  const grouped: Record<UpcomingBucket, UpcomingItem[]> = {
    today: [],
    this_week: [],
    later: [],
  };
  for (const item of items) {
    grouped[item.bucket].push(item);
  }

  const timeZone = getBrowserTimeZone();

  return (
    <section className="px-4 pt-4 pb-6">
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E5E5E5] dark:border-[#262626]">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#111111] dark:text-[#F5F5F5]">
            Upcoming
          </h1>
          <p className="text-xs text-[#666666] dark:text-[#999999] tabular-nums mt-0.5">
            {items.length === 0
              ? 'No scheduled air dates'
              : `${items.length} scheduled ${items.length === 1 ? 'episode' : 'episodes'} · ${timeZone}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshAll}
          disabled={isRefreshing}
          aria-label="Refresh schedule"
          className="min-h-[44px] px-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-xs font-medium text-[#111111] dark:text-[#F5F5F5] inline-flex items-center gap-1.5 hover:bg-[#F5F5F5] dark:hover:bg-[#1E1E1E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'Syncing' : 'Refresh'}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-base font-medium text-[#111111] dark:text-[#F5F5F5]">
            No upcoming episodes announced
          </p>
          <p className="mt-1.5 max-w-xs mx-auto text-sm text-[#666666] dark:text-[#999999]">
            {shows.length === 0
              ? 'Add ongoing TV shows to see upcoming air dates and live countdowns.'
              : 'None of your active shows currently have future release dates listed on TVMaze.'}
          </p>
          {shows.length === 0 && (
            <button
              type="button"
              onClick={onGoToAdd}
              className="mt-5 min-h-[44px] px-5 rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              Add a Show
            </button>
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {BUCKET_META.map(({ key, label }) => {
            const bucketItems = grouped[key];
            if (bucketItems.length === 0) return null;

            return (
              <div key={key}>
                <div className="flex items-baseline justify-between mb-2">
                  <h2 className="text-xs font-semibold tracking-wide text-[#111111] dark:text-[#F5F5F5]">
                    {label}
                  </h2>
                  <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                    {bucketItems.length}
                  </span>
                </div>

                <ul className="divide-y divide-[#E5E5E5] dark:divide-[#262626] bg-[#FFFFFF] dark:bg-[#141414] border border-[#E5E5E5] dark:border-[#262626] rounded-lg overflow-hidden">
                  {bucketItems.map(({ show, episode }) => {
                    const code = formatEpisodeCode(episode);
                    const releaseText = formatUpcomingRelease(episode, now);
                    const countdown = formatCountdown(episode, now);

                    return (
                      <li key={`${show.tvmazeId}-${episode.id}`}>
                        <button
                          type="button"
                          onClick={() => onSelectShow(show.tvmazeId)}
                          className="w-full min-h-[68px] flex items-center gap-3 p-3.5 text-left hover:bg-[#FAFAFA] dark:hover:bg-[#1A1A1A] transition-colors focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5]"
                        >
                          <ShowPoster src={show.posterUrl} name={show.name} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">
                              {show.name}
                            </p>
                            <p className="mt-0.5 text-xs text-[#444444] dark:text-[#CCCCCC] truncate">
                              <span className="font-semibold text-[#111111] dark:text-[#F5F5F5] tabular-nums mr-1.5">
                                {code}
                              </span>
                              <span>{episode.name}</span>
                            </p>
                            <div className="mt-1 flex items-center gap-1.5 text-xs text-[#666666] dark:text-[#999999] tabular-nums truncate">
                              <span>{releaseText}</span>
                              {show.network && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{show.network}</span>
                                </>
                              )}
                            </div>
                          </div>

                          {countdown && (
                            <div className="shrink-0 text-right pl-2">
                              <span className="text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] tabular-nums whitespace-nowrap">
                                {countdown}
                              </span>
                            </div>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
