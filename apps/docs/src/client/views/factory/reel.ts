import { makeStage, type Stage, writeScore } from '@kestack/film-toolkit';
import { rise as story } from './films/rise.ts';
import { makeTour } from './films/tour.ts';
import { LAND } from './films/world.ts';
import { WORLD } from './scenes.ts';
import type { Now, Shape } from './shared/index.ts';
import { HOMES, RIDGE } from './town.ts';

const MOST = 1_700_000;
const SLOW = 20;
const TRIES = 40;
const LEAST = 0.5;
const DUSK = 3.8;

export type Spot = readonly [number, number];

export interface Reel {
  readonly draw: (t: number, seconds: number) => void;
  readonly homes: () => readonly Spot[];
  readonly pace: (milliseconds: number) => void;
  readonly fit: () => void;
  readonly isNight: () => boolean;
  readonly isTurning: () => boolean;
  readonly dispose: () => void;
}

const isDark = () =>
  getComputedStyle(document.documentElement).colorScheme.includes('dark');

export const openReel = (host: HTMLElement, still: boolean): Reel => {
  let less = 1;
  let wanted = isDark() ? 1 : 0;
  let last = 0;
  let worn = '';
  let paces: number[] = [];
  let before: number | undefined;
  let isSettled = false;
  const now: Now = { clock: 0, night: wanted };
  const tour = makeTour();

  const measure = () => {
    const { width, height } = host.getBoundingClientRect();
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
    return makeStage(writeScore(story.film(now, shape)), {
      canvas,
      ...measure(),
      theme: story.light(last, now.night),
      live: !still,
    });
  };

  const draw = (t: number, seconds: number) => {
    last = t;
    now.clock += seconds;
    const left = wanted - now.night;
    now.night = still
      ? wanted
      : now.night + Math.sign(left) * Math.min(Math.abs(left), seconds / DUSK);
    const wears = `${now.night} ${t}`;
    if (wears !== worn) {
      worn = wears;
      stage.wear(story.light(t, now.night));
    }
    stage.draw(t, (shot) => (still ? shot : tour(shot, t, seconds)));
  };
  const close = (old: Stage) => {
    old.dispose();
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
      HOMES.map(({ x, z, tall }) => stage.where([x, LAND + tall + RIDGE, z])),
    fit: () => (shapeNow() === shape ? resize() : rebuild()),
    isNight: () => now.night > 0.5,
    isTurning: () => now.night !== wanted,
    pace: (milliseconds) => {
      if (isSettled) return;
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
      close(stage);
    },
  };
};
