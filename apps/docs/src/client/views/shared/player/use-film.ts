import { type RefObject, useEffect, useRef, useState } from 'react';
import type { MotionValue } from 'motion/react';
import { drawFilm } from './draw.ts';
import { type Film, HEIGHT, WIDTH } from './film.ts';
import { planFilm } from './plan.ts';

const SIDES = 8;
const LARGEST = 1.5;
const READY = 3;
const LOST = 0.25;
const CATCHES_UP = 0.08;
const CAPTION_LEADS = 0.3;

const reached = (all: readonly { readonly at: number }[], time: number) =>
  Math.max(
    0,
    all.findLastIndex(({ at }) => at <= time),
  );

const fontsFor = async (stage: HTMLElement) => {
  const sans = getComputedStyle(stage).fontFamily;
  const mono = getComputedStyle(stage).getPropertyValue('--font-mono');
  await Promise.all(
    [sans, mono].map((family) => document.fonts.load(`600 16px ${family}`)),
  );
  return { sans, mono };
};

export const useFilm = (
  { script, scenes }: Film,
  night: MotionValue<number>,
): {
  readonly room: RefObject<HTMLDivElement | null>;
  readonly stage: RefObject<HTMLDivElement | null>;
  readonly voice: RefObject<HTMLAudioElement | null>;
  readonly isPlaying: boolean;
  readonly seconds: number;
  readonly line: number;
  readonly chapter: number;
  readonly toggle: () => void;
  readonly seek: (time: number) => void;
} => {
  const room = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const voice = useRef<HTMLAudioElement>(null);
  const goTo = useRef<(time: number) => void>(undefined);
  const [isPlaying, setIsPlaying] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [line, setLine] = useState(0);
  const [chapter, setChapter] = useState(0);

  useEffect(() => {
    const [around, host, sound] = [room.current, stage.current, voice.current];
    if (!around || !host || !sound) return;
    const gone = new AbortController();
    const { signal } = gone;
    let draw: ReturnType<typeof drawFilm> | undefined;
    let time = 0;
    let scale = 1;
    let frame = 0;
    let last = 0;

    const show = () => {
      draw?.(time, scale, night.get());
      setSeconds(Math.floor(time));
      setLine(reached(script.lines, time + CAPTION_LEADS));
      setChapter(reached(script.chapters, time));
    };
    const tick = (now: number) => {
      const passed = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (sound.readyState >= READY) {
        const off = sound.currentTime - time - passed;
        time += passed + (Math.abs(off) > LOST ? off : off * CATCHES_UP);
      }
      show();
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      setIsPlaying(false);
    };
    const start = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
      setIsPlaying(true);
    };
    goTo.current = (to) => {
      time = to;
      sound.currentTime = to;
      show();
    };
    sound.addEventListener('play', start, { signal });
    sound.addEventListener('pause', stop, { signal });
    sound.addEventListener('ended', stop, { signal });

    const fits = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = around;
      scale = Math.min(
        (clientWidth - SIDES) / WIDTH,
        clientHeight / HEIGHT,
        LARGEST,
      );
      host.style.width = `${WIDTH * scale}px`;
      host.style.height = `${HEIGHT * scale}px`;
      show();
    });
    const darkens = night.on('change', () => {
      if (!frame) show();
    });
    const open = async () => {
      const fonts = await fontsFor(host);
      if (signal.aborted) return;
      draw = drawFilm(host, planFilm(scenes(fonts)), fonts);
      fits.observe(around);
    };
    open().catch((problem: unknown) => console.error(problem));

    return () => {
      gone.abort();
      cancelAnimationFrame(frame);
      fits.disconnect();
      darkens();
      sound.pause();
    };
  }, [script, scenes, night]);

  const toggle = () => {
    const sound = voice.current;
    if (!sound) return;
    if (!sound.paused) return sound.pause();
    if (sound.ended) goTo.current?.(0);
    sound.play().catch((problem: unknown) => console.error(problem));
  };

  return {
    room,
    stage,
    voice,
    isPlaying,
    seconds,
    line,
    chapter,
    toggle,
    seek: (time) => goTo.current?.(time),
  };
};
