import { Effect } from 'effect';
import type { Scope } from 'effect';

interface Note {
  readonly from: number;
  readonly to: number;
  readonly lasts: number;
  readonly loud: number;
}

const NOTES = {
  down: { from: 900, to: 560, lasts: 0.045, loud: 0.079 },
  up: { from: 1150, to: 840, lasts: 0.04, loud: 0.036 },
  key: { from: 560, to: 300, lasts: 0.045, loud: 0.03 },
} satisfies Record<string, Note>;

const RISE = 0.003;
const FALL = 0.03;
const SILENT = 0.0001;

const KEPT_AT = 'kestack-devtools:flow-sound';

export const hasSound = (): boolean => {
  try {
    return localStorage.getItem(KEPT_AT) === 'on';
  } catch {
    return false;
  }
};

let audioCache: AudioContext | undefined;

const canPlay = () => typeof AudioContext !== 'undefined';

const wake = () => {
  if (!canPlay() || !hasSound()) return;
  audioCache ??= new AudioContext();
  if (audioCache.state !== 'running')
    audioCache.resume().catch(() => undefined);
};

export const keepSound = (isOn: boolean) => {
  try {
    localStorage.setItem(KEPT_AT, isOn ? 'on' : 'off');
  } catch {
    return;
  }
  wake();
};

const WAKING = ['click', 'touchend', 'keydown'] as const;

const wakesOnTouch = Effect.acquireRelease(
  Effect.sync(() => {
    for (const one of WAKING) addEventListener(one, wake, true);
  }),
  () =>
    Effect.sync(() => {
      for (const one of WAKING) removeEventListener(one, wake, true);
    }),
);

export const soundWakes: Effect.Effect<void, never, Scope.Scope> =
  Effect.suspend(() => (canPlay() ? wakesOnTouch : Effect.void));

export const play = (name: keyof typeof NOTES, tune = 1) => {
  if (!hasSound() || audioCache?.state !== 'running') return;
  const { from, to, lasts, loud } = NOTES[name];
  const start = audioCache.currentTime;
  const end = start + lasts;
  const tone = audioCache.createOscillator();
  const volume = audioCache.createGain();
  tone.frequency.setValueAtTime(from * tune, start);
  tone.frequency.exponentialRampToValueAtTime(to * tune, start + FALL);
  volume.gain.setValueAtTime(SILENT, start);
  volume.gain.exponentialRampToValueAtTime(loud, start + RISE);
  volume.gain.exponentialRampToValueAtTime(SILENT, end);
  tone.connect(volume).connect(audioCache.destination);
  tone.start(start);
  tone.stop(end);
};
