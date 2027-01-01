import { useCallback, useEffect, useRef } from 'react';
import { THEME_ATTRIBUTE, useReduceMotion } from '../../foundations/index.ts';
import { LAG_MS, dotLook, type DotLook } from './dots.ts';

const LONGEST_FRAME_MS = 64;
const FIRST_FRAME_MS = 16;

/** One frame to draw, and what moves between frames. */
export interface VoiceFrame {
  readonly pen: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly look: DotLook;
  /** How long the canvas has moved, in ms, standing still under reduced motion. */
  readonly clock: number;
  /** Whether the person asked for less motion. */
  readonly isStill: boolean;
  /** The value `name` has on its way to `goal`, which takes about three times `ms`. */
  readonly ease: (
    name: string,
    goal: number,
    ms: number,
    near?: number,
  ) => number;
  /** The moment of the recording to draw, running on by itself between two updates of `ms`. */
  readonly follow: (ms: number, isHearing: boolean) => number;
}

/**
 * A canvas that draws itself only while something moves.
 *
 * `draw` runs again after each render, each `wake`, and, while it answers
 * `true` or something still eases, each frame.
 */
export function useVoiceCanvas(draw: (frame: VoiceFrame) => boolean) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  const waking = useRef(() => {});
  const isStill = useReduceMotion();
  useEffect(() => {
    latest.current = draw;
    waking.current();
  });
  useEffect(() => {
    const el = canvas.current;
    const pen = el?.getContext('2d');
    if (!el || !pen) return;
    const eased = new Map<string, number>();
    let size = { width: 0, height: 0 };
    let look: DotLook | undefined;
    let head: number | undefined;
    let frame = 0;
    let before = 0;
    let clock = 0;
    const paint = (now: number) => {
      frame = 0;
      if (!size.width) return;
      const { color } = getComputedStyle(el);
      if (look?.ink !== color || look.dots !== devicePixelRatio)
        look = dotLook(color, devicePixelRatio);
      const passed = before
        ? Math.min(LONGEST_FRAME_MS, now - before)
        : FIRST_FRAME_MS;
      if (!isStill) clock += passed;
      let isMoving = false;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.globalAlpha = 1;
      pen.clearRect(0, 0, el.width, el.height);
      const goesOn = latest.current({
        pen,
        ...size,
        look,
        clock,
        isStill,
        ease: (name, goal, ms, near = 0.004) => {
          const was = eased.get(name) ?? goal;
          const next = was + (goal - was) * (1 - Math.exp(-passed / ms));
          const isThere = Math.abs(goal - next) < near;
          eased.set(name, isThere ? goal : next);
          isMoving ||= !isThere;
          return isThere ? goal : next;
        },
        follow: (ms, isHearing) => {
          const target = Math.max(0, ms - LAG_MS);
          head ??= target;
          if (isHearing) head += passed;
          head += (target - head) * (1 - Math.exp(-passed / 200));
          return head;
        },
      });
      before = goesOn || isMoving ? now : 0;
      if (before) waking.current();
    };
    waking.current = () => {
      frame ||= requestAnimationFrame(paint);
    };
    const sized = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      size = { width, height };
      el.width = Math.round(width * devicePixelRatio);
      el.height = Math.round(height * devicePixelRatio);
      cancelAnimationFrame(frame);
      paint(performance.now());
    });
    sized.observe(el);
    const themed = new MutationObserver(() => waking.current());
    themed.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [THEME_ATTRIBUTE],
    });
    return () => {
      sized.disconnect();
      themed.disconnect();
      cancelAnimationFrame(frame);
      waking.current = () => {};
    };
  }, [isStill]);
  const wake = useCallback(() => waking.current(), []);
  return { canvas, wake };
}
