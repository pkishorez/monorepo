import { useEffect, useRef } from 'react';
import type { PointerEvent } from 'react';
import { GestureZone, useGesture } from '@kestack/use-gesture';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';
import { CELLS, drawWaves, isAlive, type Wave } from './wave.ts';

const STEP_MS = 45;

const PRESS = { force: 1, lastsMs: 1500 };

const TRAIL = { force: 0.55, lastsMs: 650 };

const REDUCED = '(prefers-reduced-motion: reduce)';

const surfaceOn = (canvas: HTMLCanvasElement) => {
  const paint = canvas.getContext('2d')!;
  let waves: ReadonlyArray<Wave> = [];
  let frame = 0;
  const draw = () => {
    const now = performance.now();
    const size = canvas.clientWidth;
    const sharpness = devicePixelRatio;
    const pixels = Math.round(size * sharpness);
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    paint.setTransform(sharpness, 0, 0, sharpness, 0, 0);
    paint.fillStyle = getComputedStyle(canvas).color;
    waves = waves.filter(isAlive(now));
    drawWaves(paint, {
      size,
      waves,
      now,
      travels: !matchMedia(REDUCED).matches,
    });
    frame = waves.length === 0 ? 0 : requestAnimationFrame(draw);
  };
  const wake = () => {
    if (frame === 0) frame = requestAnimationFrame(draw);
  };
  const resized = new ResizeObserver(wake);
  const themed = new MutationObserver(wake);
  resized.observe(canvas);
  themed.observe(document.documentElement, {
    attributeFilter: [THEME_ATTRIBUTE],
  });
  return {
    add: (wave: Wave) => {
      waves = [...waves, wave];
      wake();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      themed.disconnect();
    },
  };
};

type WaveGridProps = {
  readonly onPress: () => void;
  readonly onCross: () => void;
};

function Surface({ onPress, onCross }: WaveGridProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const surface = useRef<ReturnType<typeof surfaceOn>>(null);
  const last = useRef({ column: -1, row: -1, at: 0 });
  useEffect(() => {
    const made = surfaceOn(canvas.current!);
    surface.current = made;
    return made.stop;
  }, []);

  const cellAt = (x: number, y: number) => {
    const { left, top, width } = canvas.current!.getBoundingClientRect();
    const step = (at: number) =>
      Math.min(CELLS - 1, Math.max(0, Math.floor((at / width) * CELLS)));
    return { column: step(x - left), row: step(y - top) };
  };
  const press = (x: number, y: number) => {
    const at = performance.now();
    const cell = cellAt(x, y);
    last.current = { ...cell, at };
    surface.current?.add({ ...cell, ...PRESS, bornAt: at });
    onPress();
  };
  const move = (x: number, y: number) => {
    const at = performance.now();
    const cell = cellAt(x, y);
    const { column, row, at: before } = last.current;
    if (cell.column === column && cell.row === row) return;
    if (at - before < STEP_MS) return;
    last.current = { ...cell, at };
    surface.current?.add({ ...cell, ...TRAIL, bornAt: at });
    onCross();
  };

  useGesture({
    directions: 'all',
    onStart: (pointers) => {
      const [finger] = pointers.values();
      if (finger === undefined) return;
      press(finger.x.get(), finger.y.get());
      const moved = () => move(finger.x.get(), finger.y.get());
      finger.x.on('change', moved);
      finger.y.on('change', moved);
    },
  });
  const withMouse =
    (run: (x: number, y: number) => void) => (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.buttons === 1)
        run(event.clientX, event.clientY);
    };
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label="A grid of 2,500 dots that ripples where it is touched"
      onPointerDown={withMouse(press)}
      onPointerMove={withMouse(move)}
      className="block aspect-square w-full text-foreground"
    />
  );
}

export function WaveGrid(props: WaveGridProps) {
  return (
    <GestureZone>
      <Surface {...props} />
    </GestureZone>
  );
}
