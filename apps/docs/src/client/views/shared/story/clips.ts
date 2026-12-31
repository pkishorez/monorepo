import type { MotionValue } from 'motion/react';
import { drawFilm } from './draw.ts';
import { planFilm } from './plan.ts';
import { clipOn, STILL, type Lesson } from './telling.ts';

const SEEN = 0.6;
const RESTS = 1.4;
const ALONE = 1.6;
const FADES = { duration: 260, easing: 'ease-in-out', fill: 'both' } as const;

export const playClips = ({
  lesson,
  stages,
  night,
  isStill,
}: {
  readonly lesson: Lesson;
  readonly stages: readonly HTMLElement[];
  readonly night: MotionValue<number>;
  readonly isStill: boolean;
}) => {
  const clips = lesson.script.lines.map((line, i) => {
    const stage = stages[i]!;
    const { scenes, seconds } = clipOn(lesson, line);
    return {
      stage,
      seconds,
      time: seconds,
      draw: drawFilm(stage, planFilm(scenes)),
    };
  });
  type Clip = (typeof clips)[number];
  const seen = new Set<Clip>();
  let now: Clip | undefined;
  let latest = -1;
  let rests = 0;
  let last = 0;
  let asked = 0;
  let isOver = false;

  const show = ({ draw, time, stage }: Clip) =>
    draw(time, stage.clientWidth / STILL.width, night.get());
  const fade = async ({ stage }: Clip, to: number) => {
    const from = getComputedStyle(stage).opacity;
    await stage.animate({ opacity: [from, to] }, FADES).finished;
  };
  const start = async (clip: Clip) => {
    now = clip;
    latest = clips.indexOf(clip);
    await fade(clip, 0);
    if (now !== clip || isOver) return;
    clip.time = 0;
    rests = 0;
    show(clip);
    fade(clip, 1).catch(() => undefined);
    last = performance.now();
    asked = requestAnimationFrame(tick);
  };
  const goOn = () => {
    const next = [...clips.slice(latest + 1), ...clips.slice(0, latest + 1)];
    const clip = next.find((one) => seen.has(one));
    now = undefined;
    if (clip) start(clip).catch(() => undefined);
  };
  const tick = (at: number) => {
    if (!now) return;
    const passed = Math.min(0.1, (at - last) / 1000);
    last = at;
    if (now.time < now.seconds) {
      now.time = Math.min(now.seconds, now.time + passed);
      show(now);
    } else {
      rests += passed;
      if (rests > RESTS + (seen.size === 1 ? ALONE : 0)) return goOn();
    }
    asked = requestAnimationFrame(tick);
  };
  const stop = (clip: Clip) => {
    cancelAnimationFrame(asked);
    clip.time = clip.seconds;
    show(clip);
    fade(clip, 1).catch(() => undefined);
    goOn();
  };

  const showAll = () => {
    for (const clip of clips) show(clip);
  };
  const fits = new ResizeObserver(showAll);
  for (const { stage } of clips) fits.observe(stage);
  const looks = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const clip = clips.find(({ stage }) => stage === target)!;
        if (isIntersecting) seen.add(clip);
        else seen.delete(clip);
      }
      if (!now) goOn();
      else if (!seen.has(now)) stop(now);
    },
    { threshold: SEEN },
  );
  if (!isStill) for (const { stage } of clips) looks.observe(stage);
  const unfollow = night.on('change', showAll);

  return () => {
    isOver = true;
    now = undefined;
    cancelAnimationFrame(asked);
    fits.disconnect();
    looks.disconnect();
    unfollow();
  };
};
