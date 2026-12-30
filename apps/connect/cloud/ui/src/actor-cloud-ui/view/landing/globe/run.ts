import { feedback } from '@kestack/web-platform/ui/foundations';
import {
  HORIZON,
  RIM,
  between,
  glowAt,
  onSphere,
  paint,
  placeUnder,
  readInk,
  seenFrom,
  smooth,
  stillWater,
} from './planet/index.ts';
import type { Camera, Line } from './planet/index.ts';
import {
  STARTS_AT,
  STILL_AT,
  STOPS,
  computerAt,
  viewAt,
  within,
} from './story.ts';
import type { Computer } from './story.ts';

const PHONE = { width: 44, height: 84 } as const;

const LONGEST_FRAME = 0.05;

const SHARPEST = 2;

const LANDS = 2.6;

const TOUCH = 3.4;

const TRAIL = { every: 10, push: 0.9 } as const;

const FELT_FROM = 0.3;

const GATHERS_IN = 0.8;

const AT_ONCE = 60;

const PHONE_GROWS = { to: 2.2, room: 0.62 } as const;

const PULLS_BACK = 0.14;

const PULSE = { every: 1.5, push: 3 } as const;

const FILLS = 9;

const WAVE = { speed: 5.2, apart: 0.75, least: 0.12 } as const;

export type RunningGlobe = {
  readonly fill: (part: number | null | undefined) => void;
  readonly stop: () => void;
};

const parts = (stage: HTMLElement, name: string) =>
  Array.from(stage.querySelectorAll<HTMLElement>(`[data-part="${name}"]`));

export const startGlobe = (stage: HTMLElement): RunningGlobe => {
  const canvas = stage.querySelector('canvas')!;
  const brush = canvas.getContext('2d');
  if (brush === null) return { fill: () => {}, stop: () => {} };

  const ball = parts(stage, 'ball')[0]!;
  const phone = parts(stage, 'phone')[0]!;
  const phoneApps = parts(stage, 'app');
  const computers = parts(stage, 'computer').map((element) => {
    const capsule = parts(element, 'capsule')[0]!;
    return {
      element,
      body: parts(element, 'body')[0]!,
      shadow: parts(element, 'shadow')[0]!,
      capsule,
      ends: Array.from(capsule.children, (child) =>
        child instanceof HTMLElement ? child.offsetLeft + child.offsetWidth : 0,
      ),
      wide: capsule.offsetWidth,
    };
  });

  const water = stillWater();
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const landed = STOPS.map(() => true);
  const waiting = new Set<number>();
  let time = STARTS_AT;
  let ink = readInk(canvas);
  let size = { width: 0, height: 0, sharpness: 1 };
  let camera: Camera = { lon: 0, lat: 0, centerX: 0, centerY: 0, radius: 1 };
  let finger: { x: number; y: number } | null = null;
  let frame = 0;
  let before = 0;
  let part: number | null | undefined;
  let gathering = 0;
  let waited = 0;
  let phoneY = 0;
  const tiles = STOPS.map(() => 0);

  const gathered = () => smooth(0, 1, gathering);

  const widestRim = () => Math.min(size.width * 0.56, size.height * 0.42);

  const phoneTop = () => ({
    x: size.width / 2,
    y: size.height / 2 + widestRim() * 0.62,
  });

  const aim = () => {
    const { lon, lat, near } = viewAt(time);
    camera = {
      lon,
      lat,
      centerX: size.width / 2,
      centerY: size.height / 2,
      radius: (widestRim() / RIM) * near * (1 - PULLS_BACK * gathered()),
    };
  };

  const place = (index: number, computer: Computer): Line | null => {
    const { element, body, shadow, capsule, ends, wide } = computers[index]!;
    const stop = STOPS[index]!;
    const there = seenFrom(camera, onSphere(stop.lon, stop.lat));
    const inside = gathered();
    const at = {
      ...there,
      x: there.x + (camera.centerX - there.x) * inside,
      y: there.y + (camera.centerY - there.y) * inside,
    };
    const seen =
      smooth(HORIZON + 0.12, HORIZON + 0.4, there.depth) *
      (1 - smooth(0.45, 0.95, inside));
    element.style.visibility =
      seen * computer.shown < 0.01 ? 'hidden' : 'visible';
    if (seen === 0) return null;

    const { height, shown, on, linked, apps } = computer;
    const reach = apps.reduce(
      (sum, open, app) => sum + open * (ends[app + 1]! - ends[app]!),
      ends[0]!,
    );
    const isOpen = apps.some((open) => open > 0);
    const right = isOpen ? Math.max(0, wide - reach - 4) : wide - ends[0]!;
    element.style.opacity = String(seen);
    element.style.zIndex = String(Math.round(at.depth * 100));
    element.style.transform = `translate3d(${at.x}px, ${at.y}px, 0) scale(${(0.55 + 0.45 * at.scale) * (1 - 0.5 * inside)})`;
    body.style.transform = `translate3d(0, ${-height * 26}px, 0) scale(${1 + height * 0.5})`;
    body.style.opacity = String(shown * (0.38 + 0.62 * on));
    capsule.style.clipPath = `inset(0 ${right}px 0 0 round 99px)`;
    shadow.style.opacity = String(shown * (1 - height * 0.75));
    shadow.style.transform = `scale(${1 + height * 1.4})`;

    return linked === 0
      ? null
      : {
          from: at,
          to: phoneTop(),
          drawn: linked,
          strength: seen * (1 - inside),
          beat: ((time * 0.55 + index * 0.37) % 1) * 1.4 - 0.2,
        };
  };

  const placePhone = () => {
    const zoom = between(
      1,
      (size.height * PHONE_GROWS.room) / PHONE.height,
      PHONE_GROWS.to,
    );
    const inside = gathered();
    const rise = (size.height / 2 - phoneY - PHONE.height / 2) * inside;
    phone.style.transform = `translate3d(0, ${rise}px, 0) scale(${1 + (zoom - 1) * inside})`;
  };

  const tileAt = (index: number, linked: number) => {
    if (part === undefined) return smooth(0.8, 1, linked);
    if (part !== null) return between(0, part * STOPS.length - index, 1);
    if (lessMotion.matches) return 0.5;
    const beat = Math.sin(waited * WAVE.speed - index * WAVE.apart);
    return WAVE.least + (1 - WAVE.least) * Math.max(0, beat) ** 2;
  };

  const draw = () => {
    aim();
    placePhone();
    const now = STOPS.map((_, index) => computerAt(index, time));
    const lines = now
      .map((computer, index) => place(index, computer))
      .filter((line) => line !== null);
    tiles.forEach((tile, index) => {
      phoneApps[index]!.style.opacity = String(tile);
    });
    const rim = camera.radius * RIM;
    ball.style.width = ball.style.height = `${2 * rim}px`;
    ball.style.transform = `translate(${camera.centerX - rim}px, ${camera.centerY - rim}px)`;
    paint({
      brush,
      ...size,
      camera,
      ink,
      water: water.height,
      glows: now.map(({ on, height, shown }, index) =>
        glowAt(STOPS[index]!, on * shown * (1 - height) * (1 - gathered())),
      ),
      lines,
    });
  };

  const land = () => {
    STOPS.forEach((stop, index) => {
      const { hasLanded } = computerAt(index, time);
      if (hasLanded && !landed[index] && part === undefined)
        water.drop(stop, LANDS);
      landed[index] = hasLanded;
      if (waiting.has(index) && Math.abs(water.heightAt(stop)) > FELT_FROM) {
        waiting.delete(index);
        feedback('pass');
      }
    });
  };

  const gather = (seconds: number) => {
    const pulses = Math.floor(waited / PULSE.every);
    waited = part === undefined ? 0 : waited + seconds;
    gathering = between(
      0,
      gathering + (part === undefined ? -1 : 1) * (seconds / GATHERS_IN),
      1,
    );
    if (Math.floor(waited / PULSE.every) > pulses)
      touch({ x: camera.centerX, y: camera.centerY }, PULSE.push);
    const closer = 1 - Math.exp(-FILLS * seconds);
    STOPS.forEach((_, index) => {
      const { linked } = computerAt(index, time);
      tiles[index]! += (tileAt(index, linked) - tiles[index]!) * closer;
    });
  };

  const run = (at: number) => {
    frame = requestAnimationFrame(run);
    const seconds = Math.min(LONGEST_FRAME, (at - before) / 1000);
    before = at;
    time = within(time + seconds);
    gather(seconds);
    land();
    water.run(seconds);
    draw();
  };

  const start = () => {
    cancelAnimationFrame(frame);
    if (lessMotion.matches) {
      time = STILL_AT;
      gather(AT_ONCE);
      draw();
      return;
    }
    before = performance.now();
    frame = requestAnimationFrame(run);
  };

  const measure = () => {
    const sharpness = Math.min(SHARPEST, devicePixelRatio);
    size = {
      width: stage.clientWidth,
      height: stage.clientHeight,
      sharpness,
    };
    canvas.width = size.width * sharpness;
    canvas.height = size.height * sharpness;
    const top = phoneTop();
    phone.style.left = `${size.width / 2 - PHONE.width / 2}px`;
    phoneY = Math.min(top.y, size.height - PHONE.height);
    phone.style.top = `${phoneY}px`;
    draw();
  };

  const under = (event: PointerEvent) => {
    const { left, top } = stage.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  };

  const touch = (at: { x: number; y: number }, push: number) => {
    const spot = placeUnder(camera, at.x, at.y);
    if (spot === null) return false;
    water.drop(spot, push);
    return true;
  };

  const press = (event: PointerEvent) => {
    if (lessMotion.matches) return;
    finger = under(event);
    if (!touch(finger, TOUCH)) return;
    feedback('press', 'light');
    STOPS.forEach((stop, index) => {
      const { depth } = seenFrom(camera, onSphere(stop.lon, stop.lat));
      if (landed[index] && depth > HORIZON + 0.3) waiting.add(index);
      else waiting.delete(index);
    });
  };

  const move = (event: PointerEvent) => {
    if (finger === null) return;
    const now = under(event);
    if (Math.hypot(now.x - finger.x, now.y - finger.y) < TRAIL.every) return;
    finger = now;
    touch(now, TRAIL.push);
  };

  const lift = () => {
    finger = null;
  };

  const sizes = new ResizeObserver(measure);
  sizes.observe(stage);
  const themes = new MutationObserver(() => {
    ink = readInk(canvas);
    draw();
  });
  themes.observe(document.documentElement, { attributes: true });
  lessMotion.addEventListener('change', start);
  stage.addEventListener('pointerdown', press);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
  measure();
  start();

  return {
    fill: (now) => {
      part = now;
      if (lessMotion.matches) start();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      themes.disconnect();
      lessMotion.removeEventListener('change', start);
      stage.removeEventListener('pointerdown', press);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', lift);
      window.removeEventListener('pointercancel', lift);
    },
  };
};
