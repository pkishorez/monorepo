import { Effect } from 'effect';
import type { Scope } from 'effect';
import {
  NOTES,
  NOTE_SHAPE,
} from '../../../../server/rpc/session/contract/index.ts';
import type { FlowSound } from '../../../../server/rpc/session/contract/index.ts';

const { rise: RISE, fall: FALL, silent: SILENT } = NOTE_SHAPE;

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

export const play = (name: FlowSound, tune: number) => {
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
