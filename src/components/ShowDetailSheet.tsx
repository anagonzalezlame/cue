import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  ALL_SHOW_STATUSES,
  SHOW_STATUS_LABELS,
  type EpisodeData,
  type ShowStatus,
  type TrackedShow,
} from '../types.ts';
import {
  formatAiredDate,
  formatCountdown,
  formatEpisodeCode,
  formatRelativeSyncTime,
  formatUpcomingRelease,
  getSeasonGroups,
  getShowProgressStats,
  isEpisodeAired,
} from '../utils/episodes.ts';
import { BottomSheet } from './BottomSheet.tsx';
import { ShowPoster } from './ShowPoster.tsx';

interface ShowDetailSheetProps {
  show: TrackedShow | null;
  now: Date;
  isRefreshing: boolean;
  onClose: () => void;
  onRefreshShow: (show: TrackedShow) => void;
  onStatusChange: (show: TrackedShow, status: ShowStatus) => void;
  onToggleEpisode: (show: TrackedShow, episode: EpisodeData) => void;
  onToggleSeason: (show: TrackedShow, seasonEpisodes: EpisodeData[], markWatched: boolean) => void;
  onOpenJumpProgress: (show: TrackedShow) => void;
  onRemoveShow: (show: TrackedShow) => void;
}

export function ShowDetailSheet({
  show,
  now,
  isRefreshing,
  onClose,
  onRefreshShow,
  onStatusChange,
  onToggleEpisode,
  onToggleSeason,
  onOpenJumpProgress,
  onRemoveShow,
}: ShowDetailSheetProps) {
  const [expandedSeasons, setExpandedSeasons] = useState<Record<number, boolean>>({});
  const [expandedEpisodeId, setExpandedEpisodeId] = useState<number | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const seasonGroups = useMemo(
    () => (show ? getSeasonGroups(show.episodes) : []),
    [show],
  );

  // Auto-open the season containing the next unwatched aired episode (or latest season)
  useEffect(() => {
    if (!show) return;
    setConfirmRemove(false);
    setExpandedEpisodeId(null);

    const watchedSet = new Set(show.watchedEpisodeIds);
    const groups = getSeasonGroups(show.episodes);
    const activeSeason =
      groups.find((g) => g.regular.some((ep) => !watchedSet.has(ep.id)))?.season ??
      groups[groups.length - 1]?.season;

    const nextExpanded: Record<number, boolean> = {};
    for (const group of groups) {
      nextExpanded[group.season] = group.season === activeSeason;
    }
    setExpandedSeasons(nextExpanded);
  }, [show?.tvmazeId]);

  if (!show) return null;

  const watchedSet = new Set(show.watchedEpisodeIds);
  const stats = getShowProgressStats(show, now);
  const metadataParts = [
    show.network,
    show.tvmazeStatus,
    `Synced ${formatRelativeSyncTime(show.lastSyncedAt, now)}`,
  ].filter(Boolean);

  const toggleSeasonAccordion = (seasonNum: number) => {
    setExpandedSeasons((prev) => ({ ...prev, [seasonNum]: !prev[seasonNum] }));
  };

  return (
    <BottomSheet
      open={Boolean(show)}
      onClose={onClose}
      title={show.name}
      subtitle={metadataParts.join(' · ')}
    >
      {/* Header summary & primary actions */}
      <div className="flex items-start gap-3.5 pb-4 border-b border-[#E5E5E5] dark:border-[#262626]">
        <ShowPoster src={show.posterUrl} name={show.name} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] tabular-nums">
              {stats.watchedAired} / {stats.totalAired} aired watched
            </span>
            <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
              {stats.percentAired}%
            </span>
          </div>
          <div
            className="mt-1.5 h-[3px] w-full bg-[#EAEAEA] dark:bg-[#262626] rounded-full overflow-hidden"
            aria-hidden="true"
          >
            <div
              className="h-full bg-[#111111] dark:bg-[#F5F5F5] transition-[width] duration-200"
              style={{ width: `${stats.percentAired}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenJumpProgress(show)}
              className="min-h-[44px] px-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-xs font-medium text-[#111111] dark:text-[#F5F5F5] inline-flex items-center gap-1.5 hover:border-[#111111] dark:hover:border-[#F5F5F5] transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Set Progress</span>
            </button>

            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => onRefreshShow(show)}
              className="min-h-[44px] px-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-xs font-medium text-[#111111] dark:text-[#F5F5F5] inline-flex items-center gap-1.5 hover:border-[#111111] dark:hover:border-[#F5F5F5] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Refreshing' : 'Refresh Schedule'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Status Selector */}
      <div className="py-4 border-b border-[#E5E5E5] dark:border-[#262626]">
        <p className="text-xs font-medium text-[#666666] dark:text-[#999999] mb-2">Status</p>
        <div className="flex flex-wrap gap-1.5">
          {ALL_SHOW_STATUSES.map((status) => {
            const active = show.userStatus === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => onStatusChange(show, status)}
                className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] dark:border-[#F5F5F5]'
                    : 'bg-[#FFFFFF] text-[#666666] border-[#E5E5E5] hover:text-[#111111] dark:bg-[#141414] dark:text-[#999999] dark:border-[#262626] dark:hover:text-[#F5F5F5]'
                }`}
              >
                {SHOW_STATUS_LABELS[status]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Season & Episode Guide */}
      <div className="py-4 space-y-3">
        <div className="flex items-baseline justify-between">
          <p className="text-xs font-medium text-[#666666] dark:text-[#999999]">Episodes</p>
          <p className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
            {seasonGroups.length} {seasonGroups.length === 1 ? 'season' : 'seasons'}
          </p>
        </div>

        {seasonGroups.length === 0 ? (
          <p className="text-sm text-[#666666] dark:text-[#999999] py-4 text-center">
            No episodes available from TVMaze yet.
          </p>
        ) : (
          seasonGroups.map(({ season, regular, specials }) => {
            const isExpanded = Boolean(expandedSeasons[season]);
            const watchedInSeason = regular.filter((ep) => watchedSet.has(ep.id)).length;
            const airedInSeason = regular.filter((ep) => isEpisodeAired(ep, now));
            const batchTargets = airedInSeason.length > 0 ? airedInSeason : regular;
            const allBatchWatched =
              batchTargets.length > 0 && batchTargets.every((ep) => watchedSet.has(ep.id));

            return (
              <div
                key={season}
                className="border border-[#E5E5E5] dark:border-[#262626] rounded-lg overflow-hidden bg-[#FFFFFF] dark:bg-[#141414]"
              >
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#FAFAFA] dark:bg-[#181818]">
                  <button
                    type="button"
                    onClick={() => toggleSeasonAccordion(season)}
                    className="flex-1 min-h-[44px] flex items-center gap-2 text-left"
                    aria-expanded={isExpanded}
                  >
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#666666] dark:text-[#999999] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#666666] dark:text-[#999999] shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] tabular-nums">
                      Season {season}
                    </span>
                    <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                      {watchedInSeason} / {regular.length}
                    </span>
                  </button>

                  {regular.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onToggleSeason(show, batchTargets, !allBatchWatched)}
                      className="min-h-[44px] px-2.5 text-xs font-medium text-[#111111] dark:text-[#F5F5F5] hover:underline whitespace-nowrap shrink-0"
                    >
                      {allBatchWatched ? 'Unmark season' : 'Mark season'}
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <ul className="divide-y divide-[#E5E5E5] dark:divide-[#262626] border-t border-[#E5E5E5] dark:border-[#262626]">
                    {regular.map((episode) => {
                      const watched = watchedSet.has(episode.id);
                      const aired = isEpisodeAired(episode, now);
                      const code = formatEpisodeCode(episode);
                      const countdown = !aired ? formatCountdown(episode, now) : null;
                      const dateLabel = aired
                        ? formatAiredDate(episode, now)
                        : formatUpcomingRelease(episode, now);
                      const isOpen = expandedEpisodeId === episode.id;

                      return (
                        <li key={episode.id} className="px-3 py-2">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => onToggleEpisode(show, episode)}
                              aria-label={
                                watched
                                  ? `Mark ${code} unwatched`
                                  : `Mark ${code} watched`
                              }
                              aria-pressed={watched}
                              className={`min-w-[44px] min-h-[44px] -ml-1.5 flex items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#F5F5F5]`}
                            >
                              <span
                                className={`w-6 h-6 rounded-md border flex items-center justify-center transition-colors ${
                                  watched
                                    ? 'bg-[#111111] border-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:border-[#F5F5F5] dark:text-[#0A0A0A]'
                                    : 'border-[#CCCCCC] dark:border-[#404040] bg-transparent'
                                }`}
                              >
                                {watched && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedEpisodeId((prev) =>
                                  prev === episode.id ? null : episode.id,
                                )
                              }
                              className="flex-1 min-w-0 py-1 text-left"
                            >
                              <p
                                className={`text-sm truncate ${
                                  watched
                                    ? 'text-[#666666] dark:text-[#888888]'
                                    : 'text-[#111111] dark:text-[#F5F5F5] font-medium'
                                }`}
                              >
                                <span className="font-semibold tabular-nums mr-1.5">{code}</span>
                                <span>{episode.name}</span>
                              </p>
                              <div className="mt-0.5 flex items-center flex-wrap gap-x-1.5 text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                                <span>{dateLabel}</span>
                                {episode.runtime && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{episode.runtime}m</span>
                                  </>
                                )}
                                {countdown && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-medium text-[#111111] dark:text-[#F5F5F5]">
                                      {countdown}
                                    </span>
                                  </>
                                )}
                              </div>
                            </button>
                          </div>

                          {isOpen && episode.summary && (
                            <p className="mt-1.5 mb-1 pl-10 pr-2 text-xs text-[#666666] dark:text-[#999999] leading-relaxed">
                              {episode.summary}
                            </p>
                          )}
                        </li>
                      );
                    })}

                    {specials.length > 0 && (
                      <li className="px-3 py-2 bg-[#FAFAFA] dark:bg-[#181818]">
                        <p className="text-xs font-medium text-[#666666] dark:text-[#999999] mb-1.5">
                          Specials (excluded from sequential episode count)
                        </p>
                        <div className="space-y-1.5">
                          {specials.map((special) => {
                            const watched = watchedSet.has(special.id);
                            return (
                              <div key={special.id} className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => onToggleEpisode(show, special)}
                                  aria-label={`Toggle special ${special.name}`}
                                  aria-pressed={watched}
                                  className="min-w-[44px] min-h-[44px] -ml-1.5 flex items-center justify-center rounded-lg"
                                >
                                  <span
                                    className={`w-6 h-6 rounded-md border flex items-center justify-center transition-colors ${
                                      watched
                                        ? 'bg-[#111111] border-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:border-[#F5F5F5] dark:text-[#0A0A0A]'
                                        : 'border-[#CCCCCC] dark:border-[#404040]'
                                    }`}
                                  >
                                    {watched && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                                  </span>
                                </button>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs text-[#111111] dark:text-[#E5E5E5] truncate">
                                    <span className="font-semibold tabular-nums mr-1.5">
                                      Special
                                    </span>
                                    <span>{special.name}</span>
                                  </p>
                                  <p className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                                    {formatAiredDate(special, now)}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </li>
                    )}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Remove Show */}
      <div className="pt-4 border-t border-[#E5E5E5] dark:border-[#262626]">
        {!confirmRemove ? (
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            className="w-full min-h-[44px] px-4 rounded-lg border border-[#E5E5E5] dark:border-[#262626] text-xs font-medium text-[#666666] dark:text-[#999999] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#F5F5F5] inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove from Library</span>
          </button>
        ) : (
          <div className="p-3 rounded-lg border border-[#111111] dark:border-[#F5F5F5] bg-[#FAFAFA] dark:bg-[#1A1A1A] flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-[#111111] dark:text-[#F5F5F5]">
              Remove {show.name}?
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmRemove(false)}
                className="min-h-[44px] px-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-xs font-medium text-[#111111] dark:text-[#F5F5F5]"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={() => onRemoveShow(show)}
                className="min-h-[44px] px-3 rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium"
              >
                Remove
              </button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
