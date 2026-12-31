import { makeStage, type Stage, writeScore } from '@kestack/film-toolkit';
import { DOTS, rise as story } from './films/rise.ts';
import { makeTour } from './films/tour.ts';
import { LAND } from './films/city/plan.ts';
import { makeRipples } from './ripples.ts';
import { WORLD } from './scenes.ts';
import { clamp, ease, framed, type Now, type Shape } from './shared/index.ts';
import { HOMES, RIDGE } from './town.ts';

const MOST = 1_700_000;
const SLOW = 20;
const TRIES = 40;
const LEAST = 0.5;
const DUSK = 1.6;
const SOFTENS = 5;
const NEARLY = 0.002;
const ARRIVES = 1.35;
const DOTS_AT = 0.35;
const SETTLED = 0.14;
const FACTORY = { long: 17.5, deep: 7.8 };

export type Spot = readonly [number, number];

export interface Reel {
  readonly draw: (t: number, seconds: number) => void;
  readonly homes: () => readonly { readonly at: Spot; readonly seen: number }[];
  readonly pace: (milliseconds: number) => void;
  readonly fit: () => void;
  readonly night: () => number;
  readonly isMoving: () => boolean;
  readonly isArriving: () => boolean;
  readonly dots: () => { readonly at: Spot; readonly across: number };
  readonly arrive: () => void;
  readonly tap: (x: number, y: number) => void;
  readonly dispose: () => void;
}

const isDark = () =>
  getComputedStyle(document.documentElement).colorScheme.includes('dark');

const seenAt = (
  home: { readonly x: number; readonly z: number },
  turn: number,
) => {
  const [across, deep] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const isBehind = home.x * Math.sin(turn) + home.z * Math.cos(turn) < 0;
  const side = Math.abs(home.x * Math.cos(turn) - home.z * Math.sin(turn));
  const hides = (across * FACTORY.long + deep * FACTORY.deep) / 2;
  return isBehind ? ease(side, hides, hides + 5) : 1;
};

export const openReel = async (
  host: HTMLElement,
  { still, from }: { readonly still: boolean; readonly from: number },
): Promise<Reel> => {
  let less = 1;
  let wanted = isDark() ? 1 : 0;
  let aim = wanted;
  let speed = 0;
  let turn = 0;
  let last = from;
  let worn = '';
  let paces: number[] = [];
  let before: number | undefined;
  let isSettled = false;
  const now: Now = {
    clock: 0,
    night: wanted,
    arrival: still || from > 0 ? 1 : 0,
    bounced: 0,
  };
  let isArriving = false;
  const tour = makeTour();
  const ripples = makeRipples();

  let size = host.getBoundingClientRect();
  const measure = () => {
    size = host.getBoundingClientRect();
    const { width, height } = size;
    const sharp =
      Math.min(
        devicePixelRatio,
        2,
        Math.sqrt(MOST / Math.max(1, width * height)),
      ) * less;
    return {
      width: Math.round(width * sharp),
      height: Math.round(height * sharp),
    };
  };
  const shapeNow = (): Shape => {
    const { width, height } = host.getBoundingClientRect();
    return width > height ? 'wide' : 'tall';
  };
  const build = (shape: Shape): Stage => {
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 size-full';
    const made = makeStage(writeScore(story.film(now, shape)), {
      canvas,
      ...measure(),
      theme: story.light(last, now.night),
      live: !still,
    });
    if (!still) ripples.prepare(made.gl);
    return made;
  };

  const darken = (seconds: number) => {
    const left = wanted - aim;
    aim += Math.sign(left) * Math.min(Math.abs(left), seconds / DUSK);
    const off = now.night - aim;
    if (still || (left === 0 && Math.abs(off) + Math.abs(speed) < NEARLY)) {
      now.night = aim = wanted;
      speed = 0;
      return;
    }
    const push = speed + SOFTENS * off;
    const fades = Math.exp(-SOFTENS * seconds);
    const next = (off + push * seconds) * fades;
    speed = push * fades - SOFTENS * next;
    now.night = clamp(aim + next);
  };

  const draw = (t: number, seconds: number) => {
    last = t;
    now.clock += seconds;
    if (now.arrival === 1 && !still) now.bounced += seconds;
    if (isArriving) now.arrival = Math.min(1, now.arrival + seconds / ARRIVES);
    darken(seconds);
    const wears = `${now.night} ${t}`;
    if (wears !== worn) {
      worn = wears;
      stage.wear(story.light(t, now.night));
    }
    stage.draw(t, (flown) => {
      const shot = still ? flown : tour(flown, t, seconds);
      turn = (shot.turn * Math.PI) / 180;
      return framed(shot, shape, size);
    });
    ripples.draw(stage.gl, now.clock);
  };
  const close = (old: Stage) => {
    old.dispose();
    old.canvas.remove();
    old.canvas
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
  };
  const resize = () => {
    const { width, height } = measure();
    stage.resize(width, height);
    draw(last, 0);
  };

  const rebuild = () => {
    const old = stage;
    shape = shapeNow();
    stage = build(shape);
    worn = '';
    draw(last, 0);
    host.replaceChildren(stage.canvas);
    close(old);
  };

  let shape = shapeNow();
  let stage = build(shape);
  try {
    await stage.settle(from);
  } catch (problem) {
    close(stage);
    throw problem;
  }
  wanted = isDark() ? 1 : 0;
  now.night = aim = wanted;
  if (!still) draw(WORLD, 0);
  host.replaceChildren(stage.canvas);

  const watcher = new MutationObserver(() => {
    wanted = isDark() ? 1 : 0;
    if (still) draw(last, 0);
  });
  watcher.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-ui-theme'],
  });

  return {
    draw,
    homes: () =>
      HOMES.map(({ x, z, tall }) => ({
        at: stage.where([x, LAND + tall + RIDGE, z]),
        seen: seenAt({ x, z }, turn),
      })),
    fit: () => (shapeNow() === shape ? resize() : rebuild()),
    night: () => now.night,
    isMoving: () =>
      now.night !== wanted ||
      ripples.isMoving(now.clock) ||
      (!still && last < SETTLED),
    isArriving: () => now.arrival < 1,
    dots: () => {
      const { across, y } = DOTS[shape];
      const [at, right] = [0, across].map((x) =>
        stage.where([x, y, DOTS_AT]),
      ) as [Spot, Spot];
      return { at, across: right[0] - at[0] };
    },
    arrive: () => {
      isArriving = true;
    },
    tap: (x, y) => {
      ripples.start(x, y, now.clock);
    },
    pace: (milliseconds) => {
      if (isSettled) return;
      if (now.night !== wanted) {
        paces = [];
        return;
      }
      paces.push(milliseconds);
      if (paces.length < TRIES) return;
      const usual = paces.toSorted((a, b) => a - b)[TRIES / 2] ?? 0;
      paces = [];
      const helped = before === undefined || usual < before * 0.93;
      if (!helped) {
        less /= 0.8;
        isSettled = true;
        return resize();
      }
      before = undefined;
      if (usual < SLOW || less * 0.8 < LEAST) return;
      before = usual;
      less *= 0.8;
      resize();
    },
    dispose: () => {
      watcher.disconnect();
      ripples.dispose();
      close(stage);
    },
  };
};
