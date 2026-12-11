import { useEffect, useRef } from 'react';
import type { ComponentProps } from 'react';
import { startBaking } from './baker.ts';
import { budget, governor } from './budget.ts';
import {
  card,
  curtain,
  compact,
  backdrop,
  ending,
  GRAIN,
  POOL,
  grain,
  grid,
  halves,
  pool,
  opening,
  rise,
  stretch,
} from './card.ts';
import { logger } from './debug.ts';
import { measure, storyEnd, storyStart } from './chapters.ts';
import type { Chapter, Side } from './chapters.ts';
import { ease, spring } from './damp.ts';
import { comet } from './follower.ts';
import { loop } from './loop.ts';
import { watchMotion } from './motion.ts';
import { painter } from './painter.ts';
import { WIDE, place, room } from './placement.ts';
import type { Spot } from './placement.ts';
import { progress } from './scroll.ts';
import { smoothScroll } from './smooth.ts';
import { DISTANCE, scene } from './stage.ts';
import { formedOf, labelLayer } from './labels.ts';
import { lookOf } from './shapes/index.ts';
import type { Baked, ShapeName } from './shapes/index.ts';
import { watchTheme } from './theme.ts';

export function Field({ follower }: { readonly follower: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const edge = useRef<HTMLDivElement>(null);
  const journey = useRef(follower);
  useEffect(() => {
    journey.current = follower;
  }, [follower]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const paper = document.createElement('div');
    paper.className = backdrop;
    for (const className of [pool, grain, grid]) {
      const layer = document.createElement('div');
      layer.className = className;
      if (className === grain) layer.style.backgroundImage = GRAIN;
      if (className === pool) layer.style.backgroundImage = POOL;
      paper.appendChild(layer);
    }
    el.appendChild(paper);
    const canvas = document.createElement('canvas');
    canvas.className =
      'relative block h-full w-full opacity-0 transition-opacity duration-700 ease-out';
    el.appendChild(canvas);
    const unsmooth = smoothScroll();
    const stop = run(canvas, paper, () => journey.current, [
      veil.current,
      edge.current,
    ]);
    return () => {
      unsmooth();
      stop();
      canvas.remove();
      paper.remove();
    };
  }, []);
  return (
    <>
      <div ref={veil} aria-hidden className={curtain} />
      <div ref={edge} aria-hidden className={rise} />
      <div
        ref={stage}
        aria-hidden
        data-field-stage
        className="pointer-events-none fixed inset-x-0 top-0 z-[3] h-lvh w-full lg:z-0"
      />
    </>
  );
}

export const shapeAt = (shape: ShapeName, side: Side = 'center') => ({
  'data-field-shape': shape,
  'data-field-side': side,
});

export function Stop({
  shape,
  side = 'right',
  first = false,
  last = false,
  tight = false,
  children,
  ...section
}: {
  readonly shape: ShapeName;
  readonly side?: Side;
  readonly first?: boolean;
  readonly last?: boolean;
  readonly tight?: boolean;
} & ComponentProps<'section'>) {
  return (
    <section
      {...section}
      {...shapeAt(shape, side)}
      className={first ? opening : last ? ending : tight ? compact : stretch}
    >
      <div className={halves}>
        <div data-field-words className={card(side, first)}>
          {children}
        </div>
      </div>
    </section>
  );
}

const restyle = (
  el: HTMLElement,
  styles: ReadonlyArray<readonly [string, string]>,
) => {
  for (const [name, value] of styles)
    if (el.style.getPropertyValue(name) !== value)
      el.style.setProperty(name, value);
};

function run(
  canvas: HTMLCanvasElement,
  paper: HTMLElement,
  journey: () => boolean,
  veils: ReadonlyArray<HTMLElement | null>,
): () => void {
  const log = logger();
  log.debug(
    'mount',
    location.pathname,
    `${innerWidth}x${innerHeight}@${devicePixelRatio}`,
  );
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl) {
    log.warn(
      'no WebGL2 here (is hardware acceleration or WebGL turned off?); the field is off',
    );
    return () => {};
  }
  if (log.on) {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    log.debug(
      'WebGL2 on',
      info
        ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER),
    );
  }

  const plan = budget();
  let chapters: Chapter[] = [];
  let spots: Spot[] = [];
  let viewHeight = window.innerHeight;
  let cssWidth = 0;
  let cssHeight = 0;
  let alive = true;
  let start: number | null = null;
  let end: number | null = null;
  const focus = () =>
    cssWidth < WIDE
      ? (room(viewHeight).bottom + viewHeight) / 2
      : viewHeight / 2;
  const stage = canvas.parentElement;
  const words = labelLayer(stage ?? canvas, log.on);
  const left = (
    all: readonly Chapter[],
    at: number,
    line: number,
    [high, low]: readonly [number, number],
  ) => {
    const read = all[all.length - 1]!.middle - line;
    const from = Math.max(at - viewHeight * high, read);
    const to = Math.max(at - viewHeight * low, from + 1);
    const x = Math.min(Math.max((window.scrollY - from) / (to - from), 0), 1);
    return x * x * (3 - 2 * x);
  };
  let cast: ShapeName[] = [];
  let warnedCast = false;
  const remeasure = () => {
    if (!alive) return;
    const w = canvas.clientWidth;
    if (w !== cssWidth) words.remeasure();
    const h = canvas.clientHeight;
    const heightOnly = plan.small && w === cssWidth && cssHeight > 0;
    if (!heightOnly) {
      cssWidth = w;
      cssHeight = h;
      viewHeight = window.innerHeight;
    }
    chapters = measure();
    start = storyStart();
    end = storyEnd();
    spots = chapters.map((c) => place(c.side, cssWidth, cssHeight));
    if (
      !warnedCast &&
      cast.length > 0 &&
      chapters.some((c) => !cast.includes(c.shape))
    ) {
      warnedCast = true;
      log.warn(
        'a Chapter appeared after the field mounted; its shape was not baked and draws as the first one',
      );
    }
  };
  remeasure();
  const resizes = new ResizeObserver(remeasure);
  resizes.observe(document.body);
  window.addEventListener('resize', remeasure);
  void document.fonts?.ready.then(() => {
    words.remeasure();
    remeasure();
  });

  cast = [...new Set(chapters.map((c) => c.shape))];
  const layers = cast.length;

  log.debug('chapters', chapters.map((c) => `${c.shape}:${c.side}`).join(' '));
  log.debug(
    'budget',
    `${plan.width * plan.rows} particles`,
    `dpr ${plan.dpr}`,
    plan.small ? 'small screen' : 'wide screen',
  );
  let paint: ReturnType<typeof painter>;
  try {
    paint = painter(gl, { ...plan, layers });
  } catch (e) {
    log.error('the field could not start; it is off.', e);
    words.dispose();
    resizes.disconnect();
    window.removeEventListener('resize', remeasure);
    return () => {};
  }

  const baked: Array<Baked | undefined> = [];
  const ready = cast.map(() => false);
  const stopBaking = startBaking(
    plan.width * plan.rows,
    cast,
    (index, shape) => {
      baked[index] = shape;
      if (!gl.isContextLost()) paint.layer(index, shape);
      ready[index] = true;
    },
    log,
  );

  const theme = watchTheme();
  const motion = watchMotion();
  const tail = comet();
  const sharpness = governor(plan.dpr);

  const t = spring(progress(chapters, window.scrollY, focus()), 0.12);
  let time = 0;
  let still = motion.calm() ? 0 : 1;
  let intro = motion.calm() ? 1 : 0;
  let dark = theme.dark() ? 1 : 0;
  let shown = false;
  let lastDpr = plan.dpr;
  const late = window.setTimeout(() => {
    if (shown) return;
    const missing = cast.filter((_, index) => !ready[index]);
    log.warn(
      'nothing drawn 3 s after mounting.',
      missing.length > 0
        ? `Still waiting for shapes: ${missing.join(', ')}.`
        : 'Every shape is baked; the loop has not drawn.',
      document.hidden ? 'The tab is hidden.' : '',
      'Add ?debug to the URL for the full trace.',
    );
  }, 3000);
  let lastDrawn = '';

  let frameAt = performance.now();
  const frames = loop((_, dt) => {
    frameAt = performance.now();
    if (!ready[0]) return;
    const calm = motion.calm();
    still = ease(still, calm ? 0 : 1, 0.5, dt);
    time += dt * still;
    intro = calm ? 1 : Math.min(1, intro + dt / 1.4);
    const darkTarget = theme.dark() ? 1 : 0;
    dark +=
      Math.sign(darkTarget - dark) *
      Math.min(Math.abs(darkTarget - dark), dt / 0.3);
    const at = t.step(progress(chapters, window.scrollY, focus()), dt);
    const rising =
      start === null ? 0 : (window.scrollY + viewHeight - start) / 160;
    const gone = end === null ? 0 : left(chapters, end, focus(), [0.95, 0.6]);
    const lifted = end === null ? 0 : left(chapters, end, focus(), [0.6, 0.4]);
    const drawn = (
      Math.min(1, Math.max(0, rising, at / 0.3)) *
      (1 - lifted)
    ).toFixed(3);
    for (const veil of veils)
      if (veil && veil.style.opacity !== drawn) veil.style.opacity = drawn;
    const visible = (1 - gone).toFixed(3);
    if (stage && stage.style.opacity !== visible) stage.style.opacity = visible;

    const aspect = cssWidth / Math.max(cssHeight, 1);

    tail.step({
      t: at,
      time,
      dt,
      spots,
      aspect,
      on: journey() && cssWidth >= WIDE,
    });

    const dpr = sharpness(dt);
    if (dpr !== lastDpr) {
      log.debug('frames are slow; sharpness down to dpr', dpr.toFixed(2));
      lastDpr = dpr;
    }
    const width = Math.round(cssWidth * dpr);
    const height = Math.round(cssHeight * dpr);
    const key = `${at}|${dark}|${width}|${height}|${still}|${tail.head[3]}|${ready.join()}`;
    if (calm && key === lastDrawn) return;
    lastDrawn = key;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const { a, b, blend, shapes, held } = scene({
      chapters,
      spots,
      t: at,
      time,
      cast,
      ready,
      comet: tail.head[3],
    });
    paint.paint({
      width,
      height,
      size: 1.55 * dpr,
      aspect,
      distance: DISTANCE,
      time,
      motion: still,
      intro,
      dark,
      blend,
      a,
      b,
      comet: tail.head,
      ribbon: tail.ribbon,
      ribbonCount: tail.ribbonCount,
    });
    const [cx, cy] = [
      a.center[0] + (b.center[0] - a.center[0]) * blend,
      a.center[1] + (b.center[1] - a.center[1]) * blend,
    ];
    const scale = a.scale + (b.scale - a.scale) * blend;
    const under =
      lookOf(shapes[0]).grid +
      (lookOf(shapes[1]).grid - lookOf(shapes[0]).grid) * blend;
    restyle(paper, [
      ['--grid-x', `${(((cx / aspect + 1) / 2) * cssWidth).toFixed(1)}px`],
      ['--grid-y', `${(((1 - cy) / 2) * cssHeight).toFixed(1)}px`],
      ['--grid-r', `${(scale * cssHeight * 0.85).toFixed(1)}px`],
      ['opacity', shown ? (under * intro).toFixed(3) : '0'],
    ]);

    const [leaving, reaching] = formedOf(blend);
    words.draw({
      shapes: held
        ? [{ name: shapes[0], pose: a, formed: intro }]
        : [
            { name: shapes[0], pose: a, formed: leaving * intro },
            { name: shapes[1], pose: b, formed: reaching * intro },
          ],
      clock: { time, motion: still },
      width: cssWidth,
      height: cssHeight,
      aspect,
      distance: DISTANCE,
      room: cssWidth < WIDE ? room(cssHeight) : undefined,
    });
    if (!shown) {
      shown = true;
      canvas.style.opacity = '1';
      log.debug(
        'first frame drawn',
        `${width}x${height}`,
        dark > 0.5 ? 'dark' : 'light',
        calm ? 'reduced motion' : '',
      );
    }
    if (log.on) beat(width, height);
  });

  const watchdog = log.on
    ? window.setInterval(() => {
        const quiet = performance.now() - frameAt;
        if (quiet > 1500 && !document.hidden)
          log.warn(
            `no frame for ${(quiet / 1000).toFixed(1)} s with the tab in view: the browser is not animating this page`,
          );
      }, 2000)
    : 0;

  let beats = 0;
  let beatAt = performance.now();
  const beat = (width: number, height: number) => {
    beats++;
    const now = performance.now();
    if (now - beatAt < 2000) return;
    const bound = gl.getParameter(
      gl.FRAMEBUFFER_BINDING,
    ) as WebGLFramebuffer | null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bound);
    let lit = 0;
    let bare = 0;
    for (let at = 0; at < pixels.length; at += 4) {
      const colour = Math.max(pixels[at]!, pixels[at + 1]!, pixels[at + 2]!);
      const alpha = pixels[at + 3]!;
      if (alpha > 8) lit++;
      if (colour > alpha + 8) bare++;
    }
    log.debug(
      'heartbeat',
      `${Math.round((beats * 1000) / (now - beatAt))} fps`,
      `intro ${intro.toFixed(2)}`,
      `lit ${lit} of ${width * height} pixels`,
      bare > 0 ? `${bare} bare (colour, no alpha)` : 'none bare',
      `canvas opacity ${getComputedStyle(canvas).opacity}`,
      gl.isContextLost() ? 'CONTEXT LOST' : 'context ok',
      document.hidden ? 'tab hidden' : '',
    );
    beats = 0;
    beatAt = now;
  };

  let warnedLost = false;
  const lost = (e: Event) => {
    e.preventDefault();
    if (!warnedLost) {
      warnedLost = true;
      log.warn('WebGL context lost; waiting for it to come back');
    }
    frames.pause();
  };
  const restored = () => {
    log.debug('WebGL context restored');
    try {
      paint = painter(gl, { ...plan, layers });
    } catch (e) {
      log.error(
        'the field could not start again after its context came back; it is off.',
        e,
      );
      return;
    }
    baked.forEach((shape, index) => shape && paint.layer(index, shape));
    lastDrawn = '';
    frames.resume();
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  return () => {
    log.debug('unmount');
    window.clearTimeout(late);
    alive = false;
    frames.dispose();
    window.clearInterval(watchdog);
    stopBaking();
    resizes.disconnect();
    window.removeEventListener('resize', remeasure);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
    theme.dispose();
    motion.dispose();
    paint.dispose();
    words.dispose();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}
