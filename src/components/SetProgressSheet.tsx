import { useEffect, useMemo, useState } from 'react';
import type { EpisodeData } from '../types.ts';
import {
  formatEpisodeCode,
  getSeasonGroups,
  isEpisodeAired,
  isRegularEpisode,
} from '../utils/episodes.ts';
import { BottomSheet } from './BottomSheet.tsx';

interface SetProgressSheetProps {
  open: boolean;
  mode: 'add' | 'edit';
  showName: string;
  episodes: EpisodeData[];
  initialWatchedIds: number[];
  now: Date;
  onClose: () => void;
  onConfirm: (watchedEpisodeIds: number[]) => void;
}

type PresetMode = 'start' | 'caught_up' | 'custom';

export function SetProgressSheet({
  open,
  mode,
  showName,
  episodes,
  initialWatchedIds,
  now,
  onClose,
  onConfirm,
}: SetProgressSheetProps) {
  const regularEpisodes = useMemo(
    () => episodes.filter(isRegularEpisode),
    [episodes],
  );

  const airedRegularEpisodes = useMemo(
    () => regularEpisodes.filter((ep) => isEpisodeAired(ep, now)),
    [regularEpisodes, now],
  );

  const seasons = useMemo(
    () => getSeasonGroups(episodes).filter((g) => g.regular.length > 0),
    [episodes],
  );

  const [preset, setPreset] = useState<PresetMode>('start');
  const [selectedSeason, setSelectedSeason] = useState<number>(seasons[0]?.season ?? 1);
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<number>(
    regularEpisodes[0]?.id ?? 0,
  );

  useEffect(() => {
    if (!open) return;

    const watchedSet = new Set(initialWatchedIds);
    const lastWatched = [...regularEpisodes].reverse().find((ep) => watchedSet.has(ep.id));

    if (lastWatched) {
      setPreset('custom');
      setSelectedSeason(lastWatched.season);
      setSelectedEpisodeId(lastWatched.id);
    } else {
      setPreset('start');
      const firstSeason = seasons[0]?.season ?? 1;
      setSelectedSeason(firstSeason);
      setSelectedEpisodeId(seasons[0]?.regular[0]?.id ?? 0);
    }
  }, [open, initialWatchedIds, regularEpisodes, seasons]);

  const seasonEpisodes = useMemo(() => {
    return seasons.find((s) => s.season === selectedSeason)?.regular ?? [];
  }, [seasons, selectedSeason]);

  const handleSeasonChange = (seasonNum: number) => {
    setSelectedSeason(seasonNum);
    const group = seasons.find((s) => s.season === seasonNum);
    if (group && group.regular.length > 0) {
      setSelectedEpisodeId(group.regular[group.regular.length - 1].id);
    }
  };

  const previewWatchedIds = useMemo(() => {
    if (preset === 'start') return [];
    if (preset === 'caught_up') return airedRegularEpisodes.map((ep) => ep.id);

    const targetIndex = regularEpisodes.findIndex((ep) => ep.id === selectedEpisodeId);
    if (targetIndex < 0) return [];
    return regularEpisodes.slice(0, targetIndex + 1).map((ep) => ep.id);
  }, [preset, airedRegularEpisodes, regularEpisodes, selectedEpisodeId]);

  const nextEpisodeAfterSelection = useMemo(() => {
    const watchedSet = new Set(previewWatchedIds);
    return regularEpisodes.find((ep) => !watchedSet.has(ep.id)) ?? null;
  }, [previewWatchedIds, regularEpisodes]);

  const handleSubmit = () => {
    // Preserve any watched special episodes if editing an existing show
    const specialWatched = episodes
      .filter((ep) => !isRegularEpisode(ep) && initialWatchedIds.includes(ep.id))
      .map((ep) => ep.id);

    onConfirm(Array.from(new Set([...previewWatchedIds, ...specialWatched])));
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={mode === 'add' ? 'Set Starting Progress' : 'Jump to Episode'}
      subtitle={showName}
      footer={
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-sm font-medium text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F5F5F5] dark:hover:bg-[#1E1E1E] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex-1 min-h-[44px] rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-sm font-medium hover:opacity-90 active:scale-[0.98] transition-all"
          >
            {mode === 'add' ? 'Add Show' : 'Save Progress'}
          </button>
        </div>
      }
    >
      {regularEpisodes.length === 0 ? (
        <p className="text-sm text-[#666666] dark:text-[#999999] py-2">
          No numbered episodes are listed for this show yet. You can still add it to track upcoming announcements.
        </p>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setPreset('start')}
            className={`w-full min-h-[56px] px-3.5 py-3 rounded-lg border text-left transition-colors ${
              preset === 'start'
                ? 'border-[#111111] dark:border-[#F5F5F5] bg-[#FAFAFA] dark:bg-[#1C1C1C]'
                : 'border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414]'
            }`}
          >
            <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5]">
              Start from Episode 1
            </p>
            <p className="text-xs text-[#666666] dark:text-[#999999] mt-0.5 tabular-nums">
              0 watched · Begins with {formatEpisodeCode(regularEpisodes[0])}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setPreset('caught_up')}
            className={`w-full min-h-[56px] px-3.5 py-3 rounded-lg border text-left transition-colors ${
              preset === 'caught_up'
                ? 'border-[#111111] dark:border-[#F5F5F5] bg-[#FAFAFA] dark:bg-[#1C1C1C]'
                : 'border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414]'
            }`}
          >
            <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5]">
              Caught up on all aired episodes
            </p>
            <p className="text-xs text-[#666666] dark:text-[#999999] mt-0.5 tabular-nums">
              Marks {airedRegularEpisodes.length} aired{' '}
              {airedRegularEpisodes.length === 1 ? 'episode' : 'episodes'} as watched
            </p>
          </button>

          <div
            className={`rounded-lg border p-3.5 transition-colors ${
              preset === 'custom'
                ? 'border-[#111111] dark:border-[#F5F5F5] bg-[#FAFAFA] dark:bg-[#1C1C1C]'
                : 'border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414]'
            }`}
          >
            <button
              type="button"
              onClick={() => setPreset('custom')}
              className="w-full text-left"
            >
              <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5]">
                Watched through a specific episode
              </p>
              <p className="text-xs text-[#666666] dark:text-[#999999] mt-0.5">
                Marks the selected episode and all prior episodes watched
              </p>
            </button>

            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="progress-season"
                  className="block text-xs font-medium text-[#666666] dark:text-[#999999] mb-1"
                >
                  Season
                </label>
                <select
                  id="progress-season"
                  value={selectedSeason}
                  onChange={(e) => {
                    setPreset('custom');
                    handleSeasonChange(Number(e.target.value));
                  }}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-sm text-[#111111] dark:text-[#F5F5F5] tabular-nums"
                >
                  {seasons.map((s) => (
                    <option key={s.season} value={s.season}>
                      Season {s.season} ({s.regular.length} eps)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="progress-episode"
                  className="block text-xs font-medium text-[#666666] dark:text-[#999999] mb-1"
                >
                  Last watched episode
                </label>
                <select
                  id="progress-episode"
                  value={selectedEpisodeId}
                  onChange={(e) => {
                    setPreset('custom');
                    setSelectedEpisodeId(Number(e.target.value));
                  }}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-sm text-[#111111] dark:text-[#F5F5F5] tabular-nums"
                >
                  {seasonEpisodes.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {formatEpisodeCode(ep)} — {ep.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="pt-1 text-xs text-[#666666] dark:text-[#999999] tabular-nums">
            <span>
              {previewWatchedIds.length} of {regularEpisodes.length} episodes marked watched.
            </span>{' '}
            {nextEpisodeAfterSelection ? (
              <span className="text-[#111111] dark:text-[#F5F5F5] font-medium">
                Next up: {formatEpisodeCode(nextEpisodeAfterSelection)}
              </span>
            ) : (
              <span className="text-[#111111] dark:text-[#F5F5F5] font-medium">
                All listed episodes watched
              </span>
            )}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
