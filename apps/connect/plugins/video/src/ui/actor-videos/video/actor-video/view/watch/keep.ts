import { useEffect, useRef, useState } from 'react';
import type { Place } from '../../logic/shared/index.ts';
import { keptTimeOf, resumeAt } from '../../logic/shared/selectors/index.ts';
import type { Player } from './player.ts';

export const throttled = <Args extends ReadonlyArray<unknown>>(
  run: (...args: Args) => void,
  ms: number,
  now: () => number = Date.now,
) => {
  let last = -Infinity;
  let held: Args | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fire = () => {
    clearTimeout(timer);
    timer = undefined;
    if (held === null) return;
    const args = held;
    held = null;
    last = now();
    run(...args);
  };
  return {
    call: (...args: Args) => {
      held = args;
      const wait = last + ms - now();
      if (wait <= 0) fire();
      else timer ??= setTimeout(fire, wait);
    },
    flush: fire,
    cancel: () => {
      clearTimeout(timer);
      timer = undefined;
      held = null;
    },
  };
};

const PLACE_MS = 2000;
const PLAYER_MS = 500;

export type Tuning = {
  readonly speed: number;
  readonly volume: number;
  readonly muted: boolean;
};

export type Keeper = {
  readonly following: (following: boolean) => void;
  readonly transcriptRow: (row: number) => void;
  readonly cutsRow: (row: number) => void;
};

const sameTuning = (one: Tuning, other: Tuning) =>
  one.speed === other.speed &&
  one.volume === other.volume &&
  one.muted === other.muted;

export function useKeep({
  player,
  place,
  tuning,
  onPlace,
  onTuning,
}: {
  readonly player: Player;
  readonly place: Place | null;
  readonly tuning: Tuning;
  readonly onPlace: (place: Place) => void;
  readonly onTuning: (tuning: Tuning) => void;
}) {
  const [resumed, setResumed] = useState<number | null>(null);
  const latest = useRef({ place, tuning, onPlace, onTuning });
  latest.current = { place, tuning, onPlace, onTuning };
  const kept = useRef<Place | null>(null);
  const [saving] = useState(() => ({
    place: throttled(() => {
      if (kept.current !== null) latest.current.onPlace(kept.current);
    }, PLACE_MS),
    tuning: throttled(
      (next: Tuning) => latest.current.onTuning(next),
      PLAYER_MS,
    ),
  }));
  const [keeper] = useState<Keeper>(() => {
    const change = (patch: Partial<Place>) => {
      if (kept.current === null) return;
      kept.current = { ...kept.current, ...patch };
      saving.place.call();
    };
    return {
      following: (following) => change({ following }),
      transcriptRow: (transcriptRow) => change({ transcriptRow }),
      cutsRow: (cutsRow) => change({ cutsRow }),
    };
  });

  const known = place !== null;
  useEffect(() => {
    if (!known) return;
    kept.current ??= latest.current.place;
    const now = () => saving.place.flush();
    const hidden = () => {
      if (document.visibilityState === 'hidden') now();
    };
    let restored = false;
    const stop = player.onAttach((video) => {
      const restore = () => {
        if (restored) return;
        restored = true;
        const at = resumeAt(kept.current?.time, video.duration);
        if (at === null) return;
        if (Math.abs(video.currentTime - at) > 0.5) video.currentTime = at;
        setResumed(at);
      };
      const timed = () => {
        if (!restored || kept.current === null) return;
        kept.current = {
          ...kept.current,
          time: keptTimeOf(video.currentTime, video.duration),
        };
        saving.place.call();
      };
      const timedNow = () => {
        timed();
        now();
      };
      const ended = () => {
        if (kept.current !== null) kept.current = { ...kept.current, time: 0 };
        now();
      };
      if (video.readyState >= HTMLMediaElement.HAVE_METADATA) restore();
      else video.addEventListener('loadedmetadata', restore, { once: true });
      video.addEventListener('timeupdate', timed);
      video.addEventListener('pause', timedNow);
      video.addEventListener('seeked', timedNow);
      video.addEventListener('ended', ended);
      return () => {
        video.removeEventListener('loadedmetadata', restore);
        video.removeEventListener('timeupdate', timed);
        video.removeEventListener('pause', timedNow);
        video.removeEventListener('seeked', timedNow);
        video.removeEventListener('ended', ended);
      };
    });
    addEventListener('pagehide', now);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      stop();
      now();
      removeEventListener('pagehide', now);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [player, known, saving]);

  const { speed, volume, muted } = tuning;
  useEffect(
    () =>
      player.onAttach((video) => {
        if (video.playbackRate !== speed) {
          video.defaultPlaybackRate = speed;
          video.playbackRate = speed;
        }
        if (video.volume !== volume) video.volume = volume;
        if (video.muted !== muted) video.muted = muted;
      }),
    [player, speed, volume, muted],
  );

  useEffect(
    () =>
      player.onAttach((video) => {
        const changed = () => {
          const next = {
            speed: video.playbackRate,
            volume: video.volume,
            muted: video.muted,
          };
          if (!sameTuning(next, latest.current.tuning))
            saving.tuning.call(next);
        };
        video.addEventListener('ratechange', changed);
        video.addEventListener('volumechange', changed);
        return () => {
          saving.tuning.flush();
          video.removeEventListener('ratechange', changed);
          video.removeEventListener('volumechange', changed);
        };
      }),
    [player, saving],
  );

  return {
    resumed,
    keeper,
    dismiss: () => setResumed(null),
    startOver: () => {
      const video = player.video();
      if (video !== null) video.currentTime = 0;
      setResumed(null);
    },
  };
}
