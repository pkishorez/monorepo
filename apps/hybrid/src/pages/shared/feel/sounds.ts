import { Effect, Queue, Stream } from 'effect';
import { onFeedback } from '@kestack/web-platform/ui/foundations';
import type { Moment } from '@kestack/web-platform/ui/foundations';

type Note = {
  readonly at: number;
  readonly hz: number;
  readonly lasts?: number;
  readonly fallsFrom?: number;
};

const LOUD = 0.12;
const LASTS = 0.2;
const RISE = 0.016;
const KNOCK = { loud: 0.22, rise: 0.003, fall: 0.03 };

const NOTES: Partial<Record<Moment, ReadonlyArray<Note>>> = {
  sent: [{ at: 0, hz: 620, fallsFrom: 1240, lasts: 0.07 }],
  done: [
    { at: 0, hz: 528 },
    { at: 0.1, hz: 792 },
  ],
  ask: [{ at: 0, hz: 240, fallsFrom: 480, lasts: 0.11 }],
  fail: [
    { at: 0, hz: 330, lasts: 0.09 },
    { at: 0.1, hz: 330, lasts: 0.13 },
  ],
};

const SILENT = 0.0001;

type AudioSession = { type: string };

const openAudio = (): AudioContext => {
  const { audioSession } = navigator as { audioSession?: AudioSession };
  if (audioSession !== undefined) audioSession.type = 'ambient';
  return new AudioContext();
};

let opened: AudioContext | undefined;

const ring = (audio: AudioContext, note: Note) => {
  const { hz, fallsFrom, lasts = LASTS } = note;
  const start = audio.currentTime + 0.01 + note.at;
  const end = start + lasts;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.setValueAtTime(fallsFrom ?? hz, start);
  if (fallsFrom !== undefined)
    tone.frequency.exponentialRampToValueAtTime(hz, start + KNOCK.fall);
  const loud = fallsFrom === undefined ? LOUD : KNOCK.loud;
  const rise = fallsFrom === undefined ? RISE : KNOCK.rise;
  volume.gain.setValueAtTime(SILENT, start);
  volume.gain.exponentialRampToValueAtTime(loud, start + rise);
  volume.gain.exponentialRampToValueAtTime(SILENT, end);
  tone.connect(volume).connect(audio.destination);
  tone.start(start);
  tone.stop(end + 0.02);
};

const awake = (): AudioContext => {
  opened ??= openAudio();
  if (opened.state !== 'running') void opened.resume();
  return opened;
};

export const playSound = async (moment: Moment): Promise<void> => {
  const notes = NOTES[moment];
  if (notes === undefined) return;
  const audio = awake();
  if (audio.state !== 'running') await audio.resume();
  for (const note of notes) ring(audio, note);
};

export const warmSound = Effect.callback<void>(() => {
  const warm = () => void awake();
  addEventListener('pointerup', warm);
  return Effect.sync(() => removeEventListener('pointerup', warm));
});

export const soundMoments: Stream.Stream<Moment> = Stream.callback<Moment>(
  (queue) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        onFeedback((moment) => {
          if (NOTES[moment] !== undefined) Queue.offerUnsafe(queue, moment);
        }),
      ),
      (stop) => Effect.sync(stop),
    ),
);
