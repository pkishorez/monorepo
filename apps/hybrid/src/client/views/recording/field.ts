import type { Marker } from '../../../../plugins/audio-recorder/index.ts';
import { PEAK_MS } from '../../../../plugins/audio-recorder/index.ts';
import type { Wave } from '../../../pages/index.ts';

export const LAG_MS = 180;
export const MARGIN = 14;
const PITCH = 3.75;
const ROWS = 5;
const SHADES = 28;
const BAR = 2.25;
const TALLEST = 40;
const TRAVEL_MS = 420;
const EDGE = 30;
const HISS = 0.01;
const QUIET = 0.05;
const DIM = 0.07;

export interface Band {
  from: number;
  to: Marker['endMs'];
  glow: number;
}
export interface Scene {
  width: number;
  height: number;
  left: number;
  right: number;
  clock: number;
  head: number;
  hearing: number;
  saved: number;
  working: number;
  at: number;
  duration: number;
  wave: Wave;
  loudest: number;
  bars: Bars;
  bands: readonly Band[];
}
export interface Bars {
  readonly first: number;
  readonly left: number;
  readonly right: number;
  readonly heights: readonly number[];
}

const unit = (n: number) => Math.max(0, Math.min(1, n));
const soft = (n: number) => unit(n) ** 2 * (3 - 2 * unit(n));
const bell = (distance: number, wide: number) =>
  Math.exp(-((distance / wide) ** 2));

export function heardAt({ from, peaks }: Wave, ms: number, loudest: number) {
  const place = ms / PEAK_MS - from - 0.5;
  const i = Math.floor(place);
  const near = (n: number) =>
    ((peaks[n - 1] ?? 0) + 2 * (peaks[n] ?? 0) + (peaks[n + 1] ?? 0)) / 4;
  const peak = near(i) + (near(i + 1) - near(i)) * (place - i);
  return unit((peak - HISS) / (Math.max(QUIET, loudest) - HISS)) ** 0.7;
}

export function heights(peaks: readonly number[], count: number) {
  if (!peaks.length) return [];
  const each = peaks.length / count;
  const raw = Array.from({ length: count }, (_, i) => {
    const first = Math.floor(i * each);
    const part = peaks.slice(
      first,
      Math.max(first + 1, Math.floor((i + 1) * each)),
    );
    const mean = part.reduce((sum, peak) => sum + peak, 0) / part.length;
    return (mean + Math.max(...part)) / 2;
  });
  const smooth = raw.map(
    (peak, i) => ((raw[i - 1] ?? peak) + 4 * peak + (raw[i + 1] ?? peak)) / 6,
  );
  const usual = smooth.toSorted((a, b) => a - b)[Math.floor(count * 0.95)]!;
  const full = Math.max(QUIET, usual);
  return smooth.map((peak) => unit((peak - HISS) / (full - HISS)) ** 0.85);
}

const grid = (width: number) => {
  const columns = Math.floor(width / PITCH);
  const inset = (width - (columns - 1) * PITCH) / 2;
  return { columns, x: (column: number) => inset + column * PITCH, inset };
};

export function barsBetween(
  peaks: readonly number[],
  width: number,
  left: number,
  right: number,
): Bars {
  const { inset } = grid(width);
  const first = Math.ceil((left - inset) / PITCH);
  const last = Math.floor((right - inset) / PITCH);
  return {
    first,
    left,
    right,
    heights: heights(peaks, Math.max(1, last - first + 1)),
  };
}

export interface Look {
  dots: number;
  ink: string;
  accent: string;
  sheet: HTMLCanvasElement;
  cell: number;
  field: HTMLCanvasElement;
  fieldAt: string;
}

export function look(ink: string, accent: string, dots: number): Look {
  const sheet = document.createElement('canvas');
  const cell = Math.ceil(PITCH * dots);
  sheet.width = cell * (SHADES + 1);
  sheet.height = cell;
  const pen = sheet.getContext('2d')!;
  pen.fillStyle = ink;
  for (let shade = 1; shade <= SHADES; shade++) {
    const light = shade / SHADES;
    pen.globalAlpha = light;
    pen.beginPath();
    pen.arc(
      (shade + 0.5) * cell,
      cell / 2,
      (0.85 + 0.5 * light) * dots,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  const field = document.createElement('canvas');
  return { dots, ink, accent, sheet, cell, field, fieldAt: '' };
}

const lobe = (turn: number) => Math.tanh(1.7 * Math.sin(turn)) / Math.tanh(1.7);

function strands(scene: Scene, across: number) {
  const t = scene.clock / 1000;
  const loud = heardAt(
    scene.wave,
    scene.head - Math.abs(across) * TRAVEL_MS,
    scene.loudest,
  );
  const tall = 0.55 + loud * (ROWS - 1);
  const turn = across * 4.7 + t * 1.7;
  const top = tall * (0.8 + 0.2 * Math.sin(across * 2.6 - t)) * lobe(turn);
  const bottom =
    -tall *
    (0.8 + 0.2 * Math.sin(across * 2 + t * 0.8 + 2)) *
    lobe(turn + 0.35 * Math.sin(t * 0.6));
  const bright = 0.45 + 0.55 * soft(loud * 1.8);
  return (row: number) => {
    const near = Math.min(Math.abs(row - top), Math.abs(row - bottom));
    const inside = row > Math.min(top, bottom) && row < Math.max(top, bottom);
    return (
      bright *
      Math.max(bell(near, 0.55), 0.2 * bell(near, 1.7), inside ? 0.12 : 0)
    );
  };
}

function pulses(scene: Scene, x: number) {
  if (scene.working < 0.01) return 0;
  const span = scene.right - scene.left;
  let light = 0;
  for (let i = 0; i < 3; i++) {
    const along = (scene.clock / 1900 + i / 3) % 1;
    light += bell(x - (scene.left + along * span), 13);
  }
  return scene.working * unit(light);
}

const edgeOf = ({ left, right }: Scene, x: number) =>
  soft((x - left) / EDGE) * soft((right - x) / EDGE);

function stamp(
  pen: CanvasRenderingContext2D,
  { dots, sheet, cell }: Look,
  x: number,
  y: number,
  light: number,
) {
  const shade = Math.round(unit(light) * SHADES);
  if (!shade) return;
  const atX = Math.round(x * dots - cell / 2);
  const atY = Math.round(y * dots - cell / 2);
  pen.drawImage(sheet, shade * cell, 0, cell, cell, atX, atY, cell, cell);
}

function paintField(scene: Scene, look: Look) {
  const { field } = look;
  const { width, height } = scene;
  const at = [width, height, scene.left, scene.right].join();
  if (look.fieldAt === at) return;
  look.fieldAt = at;
  field.width = Math.round(width * look.dots);
  field.height = Math.round(height * look.dots);
  const pen = field.getContext('2d')!;
  const { columns, x: place } = grid(width);
  for (let column = 0; column < columns; column++) {
    const x = place(column);
    const edge = edgeOf(scene, x);
    if (edge < 0.01) continue;
    for (let row = -ROWS; row <= ROWS; row++)
      stamp(pen, look, x, height / 2 + row * PITCH, DIM * bell(row, 4) * edge);
  }
}

function paintDots(pen: CanvasRenderingContext2D, scene: Scene, look: Look) {
  const { left, right, hearing, height } = scene;
  const shown = 1 - soft(scene.saved * 1.6);
  if (shown < 0.01) return;
  const span = Math.max(1, right - left);
  const { columns, x: place } = grid(scene.width);
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalAlpha = shown;
  paintField(scene, look);
  pen.drawImage(look.field, 0, 0);
  for (let column = 0; column < columns; column++) {
    const x = place(column);
    const edge = edgeOf(scene, x);
    if (edge < 0.01) continue;
    const across = ((x - (left + right) / 2) / span) * 2;
    const live = hearing > 0.01 ? strands(scene, across) : null;
    const pulse = pulses(scene, x);
    for (let row = -ROWS; row <= ROWS; row++) {
      const light = Math.max(
        row === 0 ? 0.34 * (1 - hearing) : 0,
        hearing * (live?.(row) ?? 0),
        pulse * bell(row, 1.6),
      );
      if (light > DIM)
        stamp(pen, look, x, height / 2 + row * PITCH, light * edge);
    }
  }
}

function paintBars(pen: CanvasRenderingContext2D, scene: Scene, look: Look) {
  const { bars, saved, height, duration, at } = scene;
  if (saved < 0.01 || !bars.heights.length || !duration) return;
  const { x: place } = grid(scene.width);
  const long = bars.right - bars.left;
  const time = (x: number) => ((x - bars.left) / long) * duration;
  pen.setTransform(look.dots, 0, 0, look.dots, 0, 0);
  bars.heights.forEach((level, i) => {
    const x = place(bars.first + i);
    const from = time(x - PITCH / 2);
    const to = time(x + PITCH / 2);
    const grown = soft(saved * 1.5 - (0.5 * i) / bars.heights.length);
    const tall = BAR + level * (TALLEST - BAR) * grown;
    const played = unit((at - from) / (to - from));
    const band = scene.bands.find(
      (b) => b.to !== undefined && b.from < to && b.to > from,
    );
    pen.beginPath();
    pen.roundRect(x - BAR / 2, (height - tall) / 2, BAR, tall, BAR / 2);
    pen.fillStyle = look.ink;
    pen.globalAlpha =
      saved * Math.max(0.28 + 0.72 * played, 0.9 * pulses(scene, x));
    pen.fill();
    if (!band) return;
    pen.fillStyle = look.accent;
    pen.globalAlpha = saved * band.glow * (0.5 + 0.5 * played);
    pen.fill();
  });
  pen.fillStyle = look.accent;
  for (const { from, to, glow } of scene.bands) {
    if (to !== undefined) continue;
    pen.globalAlpha = saved * glow;
    pen.beginPath();
    pen.arc(bars.left + (from / duration) * long, 7, 2.25, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = look.ink;
  pen.globalAlpha = soft(saved * 2 - 1);
  pen.beginPath();
  pen.roundRect(
    bars.left + unit(at / duration) * long - 1,
    height / 2 - 23,
    2,
    46,
    1,
  );
  pen.fill();
}

export function paint(pen: CanvasRenderingContext2D, scene: Scene, look: Look) {
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalAlpha = 1;
  pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height);
  paintDots(pen, scene, look);
  paintBars(pen, scene, look);
}
