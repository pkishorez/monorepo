import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Cut, Version } from '../../../../../actions.ts';
import type { Shown } from '../../../logic/shared/index.ts';
import { between } from './cut-times.ts';

const TELL_EVERY = 10;

const BEFORE = 2;

const AFTER = 1.5;

const startOf = ({ watched, duration, edit }: Shown, version: Version) => {
  const length = version === 'trimmed' ? (edit?.length ?? null) : duration;
  return length === null || watched < 0.02 || watched > 0.97
    ? 0
    : watched * length;
};

export const usePlayer = ({
  item,
  version,
  cuts,
  onVersion,
  onStarted,
  onWatched,
  onEnded,
}: {
  readonly item: Shown;
  readonly version: Version;
  readonly cuts: ReadonlyArray<Cut>;
  readonly onVersion: (version: Version) => void;
  readonly onStarted: () => void;
  readonly onWatched: (watched: number) => void;
  readonly onEnded: () => void;
}) => {
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(() => startOf(item, version));
  const at = useRef(time);
  const runs = useRef(false);
  const stopAt = useRef<number | null>(null);
  const told = useRef(time);
  const playing = useRef(version);
  const known = useRef(cuts);
  useLayoutEffect(() => {
    if (cuts.length > 0) known.current = cuts;
  }, [cuts]);
  useLayoutEffect(() => {
    if (playing.current === version) return;
    playing.current = version;
    at.current = between(known.current, at.current, version);
    told.current = at.current;
    setTime(at.current);
  }, [version]);
  const tell = (element: HTMLVideoElement) => {
    if (stopAt.current !== null || !(element.duration > 0)) return;
    told.current = element.currentTime;
    onWatched(Math.min(1, element.currentTime / element.duration));
  };
  const go = useCallback((to: number, play: boolean) => {
    at.current = to;
    setTime(to);
    const element = video.current;
    if (element === null) return;
    element.currentTime = to;
    if (play) void element.play().catch(() => undefined);
  }, []);
  const seek = useCallback(
    (to: number) => {
      stopAt.current = null;
      go(to, true);
    },
    [go],
  );
  const turnTo = (next: Version, to: number, play: boolean) => {
    if (next === version) {
      go(to, play);
      return;
    }
    playing.current = next;
    at.current = to;
    told.current = to;
    runs.current = play;
    setTime(to);
    onVersion(next);
  };
  return {
    video,
    time,
    seek,
    turn: (next: Version) => {
      if (next === version) return;
      stopAt.current = null;
      turnTo(next, between(cuts, at.current, next), runs.current);
    },
    playCut: (cut: Cut) => {
      stopAt.current = cut.end + AFTER;
      turnTo('original', Math.max(0, cut.start - BEFORE), true);
    },
    on: {
      onLoadedMetadata: () => {
        const element = video.current;
        if (element === null) return;
        if (at.current > 0 && at.current < element.duration)
          element.currentTime = at.current;
        if (runs.current) void element.play().catch(() => undefined);
      },
      onPlay: () => {
        runs.current = true;
        onStarted();
      },
      onPause: () => {
        runs.current = false;
        const element = video.current;
        if (element === null || element.ended) return;
        if (stopAt.current === null) tell(element);
        else if (element.currentTime >= stopAt.current) stopAt.current = null;
      },
      onTimeUpdate: () => {
        const element = video.current;
        if (element === null || element.readyState === 0) return;
        at.current = element.currentTime;
        setTime(element.currentTime);
        if (stopAt.current !== null && element.currentTime >= stopAt.current) {
          element.pause();
          told.current = element.currentTime;
        } else if (Math.abs(element.currentTime - told.current) >= TELL_EVERY)
          tell(element);
      },
      onEnded: () => {
        const previewing = stopAt.current !== null;
        stopAt.current = null;
        if (!previewing) onEnded();
      },
    },
  };
};

export type Player = ReturnType<typeof usePlayer>;
