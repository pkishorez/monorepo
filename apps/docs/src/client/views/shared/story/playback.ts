import type { MotionValue } from 'motion/react';
import { drawFilm } from './draw.ts';
import { planFilm } from './plan.ts';
import {
  measureIn,
  type Size,
  TALL,
  tell,
  type Lesson,
  WIDE,
} from './telling.ts';

const READY = 3;
const LOST = 0.25;
const CATCHES_UP = 0.08;

export type Playing = 'waiting' | 'playing' | 'paused' | 'over';

export interface Playback {
  readonly play: () => void;
  readonly pause: () => void;
  readonly seek: (time: number) => void;
  readonly end: () => void;
}

export const startPlayback = ({
  lesson,
  frame,
  stage,
  voice,
  night,
  time,
  onChange,
}: {
  readonly lesson: Lesson;
  readonly frame: HTMLElement;
  readonly stage: HTMLElement;
  readonly voice: HTMLAudioElement;
  readonly night: MotionValue<number>;
  readonly time: MotionValue<number>;
  readonly onChange: (playing: Playing) => void;
}): Playback => {
  const { seconds } = lesson.script;
  const measure = measureIn(getComputedStyle(stage).fontFamily);
  const ended = new AbortController();
  const { signal } = ended;
  let draw: ReturnType<typeof drawFilm> | undefined;
  let size: Size | undefined;
  let scale = 1;
  let playing: Playing = 'waiting';
  let isUnheard = false;
  let asked = 0;
  let last = 0;

  const show = () => draw?.(time.get(), scale, night.get());
  const become = (next: Playing) => {
    playing = next;
    onChange(next);
  };
  const timeAfter = (passed: number) => {
    const now = time.get();
    if (isUnheard) return now + passed;
    if (voice.ended) return seconds;
    if (voice.paused || voice.seeking || voice.readyState < READY) return now;
    const off = voice.currentTime - now - passed;
    return now + passed + (Math.abs(off) > LOST ? off : off * CATCHES_UP);
  };
  const tick = (now: number) => {
    asked = 0;
    if (playing !== 'playing') return;
    time.set(Math.min(seconds, timeAfter(Math.min(0.1, (now - last) / 1000))));
    last = now;
    if (time.get() < seconds) return run();
    become('over');
    voice.pause();
  };
  const run = () => {
    asked ||= requestAnimationFrame(tick);
  };
  const pause = () => {
    if (playing !== 'playing') return;
    become('paused');
    voice.pause();
  };
  const play = () => {
    if (playing === 'over') time.set(0);
    const from = playing;
    become('playing');
    last = performance.now();
    voice.currentTime = time.get();
    voice.play().catch((problem: unknown) => {
      if (signal.aborted) return;
      const name = problem instanceof DOMException ? problem.name : '';
      if (name === 'AbortError') return;
      if (name === 'NotAllowedError') return become(from);
      console.error(problem);
      isUnheard = true;
    });
    run();
  };
  const seek = (to: number) => {
    time.set(to);
    voice.currentTime = to;
    if (playing !== 'playing') become('paused');
  };

  voice.src = lesson.voice;
  voice.addEventListener(
    'pause',
    () => {
      if (!voice.ended) pause();
    },
    { signal },
  );
  const fits = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = frame;
    const next = clientWidth > clientHeight ? WIDE : TALL;
    scale = clientWidth / next.width;
    if (next !== size) {
      size = next;
      draw = drawFilm(stage, planFilm(tell(lesson, next, measure)));
    }
    show();
  });
  const stops = [time.on('change', show), night.on('change', show)];
  const load = async () => {
    await document.fonts.load(`720 40px ${getComputedStyle(stage).fontFamily}`);
    if (!signal.aborted) fits.observe(frame);
  };
  load().catch((problem: unknown) => console.error(problem));

  return {
    play,
    pause,
    seek,
    end: () => {
      ended.abort();
      cancelAnimationFrame(asked);
      fits.disconnect();
      for (const stop of stops) stop();
      voice.pause();
    },
  };
};
