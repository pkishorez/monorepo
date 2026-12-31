import { type RefObject, useEffect, useRef, useState } from 'react';
import { animate, type MotionValue } from 'motion/react';
import { drawFilm } from './draw.ts';
import type { Script } from './film.ts';
import { planFilm } from './plan.ts';
import {
  lineNamed,
  measureIn,
  opensAt,
  type Page,
  type Size,
  tell,
} from './telling.ts';

const READING = 1.3;
const SETTLES = 1.4;
const READY = 3;
const LOST = 0.25;
const CATCHES_UP = 0.08;
const AT_REST = 0.004;
const WIDE_FROM = 640;
const WHEEL_RESTS = 70;
const SWEEPS = { duration: 0.55, ease: [0.65, 0, 0.35, 1] } as const;

export interface Story {
  readonly script: Script;
  readonly voice: string;
  readonly pages: readonly Page[];
}

const between = (least: number, value: number, most: number) =>
  Math.min(most, Math.max(least, value));

const sheetFor = (width: number, height: number): Size => {
  const isWide = width >= WIDE_FROM && width > height * 1.05;
  const across = isWide ? 800 : 380;
  const tall = (across * height) / width;
  return {
    isWide,
    width: across,
    height: Math.round(
      isWide ? between(450, tall, 640) : between(560, tall, 760),
    ),
  };
};

const timesFor = ({ script, pages }: Story) =>
  pages.map((page, i) => {
    const next = pages[i + 1];
    const said = script.lines.filter(
      ({ at }) => !next || at < lineNamed(script, next.asks).at,
    );
    const end = said.at(-1)!.end;
    return {
      opens: opensAt(script, page),
      said: end,
      quiet: next ? opensAt(script, next) : script.seconds,
      still: end + SETTLES,
    };
  });

export const useStory = (story: Story, night: MotionValue<number>) => {
  const room = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const voice = useRef<HTMLAudioElement>(null);
  const moves = useRef<{
    readonly goTo: (page: number) => void;
    readonly listen: (on: boolean) => void;
  }>(undefined);
  const [page, setPage] = useState(0);
  const [isTold, setIsTold] = useState(false);
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    const elements = [room, stage, cover, scroller].map((ref) => ref.current);
    const [around, host, sheet, scroll] = elements;
    const sound = voice.current;
    if (!around || !host || !sheet || !scroll || !sound) return;
    const { pages, script } = story;
    const times = timesFor(story);
    const measure = measureIn(getComputedStyle(host).fontFamily);
    const isStill = matchMedia('(prefers-reduced-motion: reduce)');
    const gone = new AbortController();
    const { signal } = gone;
    let draw: ReturnType<typeof drawFilm> | undefined;
    let size = sheetFor(1, 1);
    let scale = 1;
    let current = -1;
    let time = 0;
    let frame = 0;
    let last = 0;
    let isHeard = false;
    let sweep: ReturnType<typeof animate> | undefined;
    let wheeled: ReturnType<typeof setTimeout> | undefined;

    const show = () => {
      draw?.(time, scale, night.get());
      setIsTold(time >= times[current]!.said);
    };
    const hush = () => sound.pause();
    const speak = () => {
      if (!isHeard || time >= times[current]!.quiet) return;
      sound.currentTime = time;
      sound.play().catch((problem: unknown) => {
        if (problem instanceof DOMException && problem.name === 'AbortError')
          return;
        console.error(problem);
        listen(false);
      });
    };
    const tick = (now: number) => {
      frame = 0;
      const passed = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { quiet, still } = times[current]!;
      if (!isHeard) time += passed * READING;
      else if (sound.paused) time += passed;
      else if (sound.readyState >= READY && !sound.seeking) {
        const off = sound.currentTime - time - passed;
        time += passed + (Math.abs(off) > LOST ? off : off * CATCHES_UP);
      }
      if (time >= quiet) hush();
      time = Math.min(time, still);
      show();
      if (time < still) run();
      else if (isHeard && current < pages.length - 1) goTo(current + 1);
      else listen(false);
    };
    const run = () => {
      if (frame) return;
      frame = requestAnimationFrame(tick);
    };
    const play = () => {
      last = performance.now();
      if (isStill.matches && !isHeard) time = times[current]!.still;
      show();
      speak();
      run();
    };
    const stageCurrent = () => {
      draw = drawFilm(
        host,
        planFilm(tell(pages[current]!, script, size, measure)),
      );
    };
    const open = (next: number) => {
      const isFirst = current < 0;
      current = next;
      time = times[next]!.opens;
      setPage(next);
      if (!isFirst)
        history.replaceState(history.state, '', `#${pages[next]!.id}`);
      stageCurrent();
      play();
    };
    const listen = (on: boolean) => {
      if (on === isHeard) return;
      isHeard = on;
      setIsListening(on);
      if (!on) return hush();
      time = times[current]!.opens;
      play();
    };
    const coverBy = (away: number) => {
      sheet.style.visibility = away ? 'visible' : 'hidden';
      sheet.style.transform = `translate3d(0,${(Math.sign(away) - away) * 100}%,0)`;
    };
    const land = (next: number) => {
      sweep = undefined;
      scroll.scrollTo({
        top: next * scroll.clientHeight,
        behavior: 'instant',
      });
      coverBy(0);
      open(next);
    };
    const goTo = (next: number) => {
      if (sweep) return;
      hush();
      if (isStill.matches) return land(next);
      const from = between(
        -1,
        scroll.scrollTop / scroll.clientHeight - current,
        1,
      );
      sweep = animate(from, next < current ? -1 : 1, {
        ...SWEEPS,
        onUpdate: coverBy,
        onComplete: () => land(next),
      });
    };
    moves.current = { goTo, listen };

    const follow = () => {
      if (sweep) return;
      const far = scroll.scrollTop / scroll.clientHeight;
      const nearest = Math.round(far);
      if (Math.abs(far - nearest) < AT_REST) {
        coverBy(0);
        if (nearest !== current) open(nearest);
        else speak();
        return;
      }
      hush();
      coverBy(between(-1, far - current, 1));
    };

    const finishWheel = () => {
      const away = scroll.scrollTop / scroll.clientHeight - current;
      if (Math.abs(away) > AT_REST && Math.abs(away) < 1)
        goTo(current + Math.sign(away));
    };
    const onWheel = () => {
      clearTimeout(wheeled);
      wheeled = setTimeout(finishWheel, WHEEL_RESTS);
    };

    const fits = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = around;
      const next = sheetFor(clientWidth, clientHeight);
      scale = Math.min(clientWidth / next.width, clientHeight / next.height);
      host.style.width = `${next.width * scale}px`;
      host.style.height = `${next.height * scale}px`;
      const isNew =
        next.isWide !== size.isWide || Math.abs(next.height - size.height) > 4;
      if (isNew) size = next;
      if (current < 0) {
        const named = pages.findIndex(({ id }) => `#${id}` === location.hash);
        scroll.scrollTo({
          top: Math.max(0, named) * clientHeight,
          behavior: 'instant',
        });
        open(Math.max(0, named));
        scroll.addEventListener('scroll', follow, { signal, passive: true });
        scroll.addEventListener('wheel', onWheel, { signal, passive: true });
        follow();
        return;
      }
      if (isNew) stageCurrent();
      scroll.scrollTo({
        top: current * scroll.clientHeight,
        behavior: 'instant',
      });
      show();
    });
    const darkens = night.on('change', () => {
      if (!frame) draw?.(time, scale, night.get());
    });
    const load = async () => {
      await document.fonts.load(
        `720 40px ${getComputedStyle(host).fontFamily}`,
      );
      if (signal.aborted) return;
      fits.observe(around);
      if (document.activeElement === document.body)
        scroll.focus({ preventScroll: true });
    };
    load().catch((problem: unknown) => console.error(problem));

    return () => {
      gone.abort();
      sweep?.stop();
      clearTimeout(wheeled);
      cancelAnimationFrame(frame);
      fits.disconnect();
      darkens();
      hush();
    };
  }, [story, night]);

  return {
    refs: { room, stage, cover, scroller, voice } satisfies Readonly<
      Record<string, RefObject<HTMLElement | null>>
    >,
    page,
    isTold,
    isListening,
    goTo: (next: number) => moves.current?.goTo(next),
    listen: (on: boolean) => moves.current?.listen(on),
  };
};
