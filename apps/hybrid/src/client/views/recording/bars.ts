import type { Mark } from '@kestack/plugin-voice';
import {
  dotGrid,
  pulseAt,
  soft,
  type DotScene,
} from '@kestack/web-platform/ui/blocks/voice-field';

export const MARGIN = 14;
const BAR = 2.25;
const TALLEST = 40;
const HISS = 0.01;
const QUIET = 0.05;

export interface Band {
  from: number;
  to: Mark['endMs'];
  glow: number;
}
export interface BarScene extends Pick<
  DotScene,
  'width' | 'height' | 'left' | 'right' | 'clock' | 'working'
> {
  saved: number;
  at: number;
  duration: number;
  bars: Bars;
  bands: readonly Band[];
  ink: string;
  accent: string;
  dots: number;
}
export interface Bars {
  readonly first: number;
  readonly left: number;
  readonly right: number;
  readonly heights: readonly number[];
}

const unit = (n: number) => Math.max(0, Math.min(1, n));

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

export function barsBetween(
  peaks: readonly number[],
  width: number,
  left: number,
  right: number,
): Bars {
  const { inset, pitch } = dotGrid(width);
  const first = Math.ceil((left - inset) / pitch);
  const last = Math.floor((right - inset) / pitch);
  return {
    first,
    left,
    right,
    heights: heights(peaks, Math.max(1, last - first + 1)),
  };
}

export function paintBars(pen: CanvasRenderingContext2D, scene: BarScene) {
  const { bars, saved, height, duration, at } = scene;
  if (saved < 0.01 || !bars.heights.length || !duration) return;
  const { pitch, x: place } = dotGrid(scene.width);
  const long = bars.right - bars.left;
  const time = (x: number) => ((x - bars.left) / long) * duration;
  pen.setTransform(scene.dots, 0, 0, scene.dots, 0, 0);
  bars.heights.forEach((level, i) => {
    const x = place(bars.first + i);
    const from = time(x - pitch / 2);
    const to = time(x + pitch / 2);
    const grown = soft(saved * 1.5 - (0.5 * i) / bars.heights.length);
    const tall = BAR + level * (TALLEST - BAR) * grown;
    const played = unit((at - from) / (to - from));
    const band = scene.bands.find(
      (b) => b.to !== undefined && b.from < to && b.to > from,
    );
    pen.beginPath();
    pen.roundRect(x - BAR / 2, (height - tall) / 2, BAR, tall, BAR / 2);
    pen.fillStyle = scene.ink;
    pen.globalAlpha =
      saved * Math.max(0.28 + 0.72 * played, 0.9 * pulseAt(scene, x));
    pen.fill();
    if (!band) return;
    pen.fillStyle = scene.accent;
    pen.globalAlpha = saved * band.glow * (0.5 + 0.5 * played);
    pen.fill();
  });
  pen.fillStyle = scene.accent;
  for (const { from, to, glow } of scene.bands) {
    if (to !== undefined) continue;
    pen.globalAlpha = saved * glow;
    pen.beginPath();
    pen.arc(bars.left + (from / duration) * long, 7, 2.25, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = scene.ink;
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
