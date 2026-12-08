import type { Program } from '../../platform/webgl/index.ts';
import { finePointer, inputs, join } from './inputs.ts';

/*
 * The light as one canvas reads it. What moves it is its Source: the
 * pointer, the phone's tilt, a place that stays, or nothing. It lives in
 * the window, not the canvas, so on a page of several canvases it is one
 * light passing from each to the next; each canvas only says where that
 * is in its own uv, which may be outside 0..1. It glides after its
 * target, and shines fully while something aims it, less at rest.
 */

/**
 * What moves the light. `auto` is the pointer under a mouse; on a phone
 * the tilt, with a finger's drag taking over while it moves. A place is
 * a share of the window, 0..1, and holds still.
 */
export type LightSource =
  | 'auto'
  | 'pointer'
  | 'tilt'
  | 'off'
  | { readonly x: number; readonly y: number };

/** How brightly the light shines when nothing aims it. */
const RESTING = 0.55;
/** How long a finger's drag holds the light before the tilt has it back, ms. */
const TOUCH_HOLD = 1500;

type Target = { x: number; y: number; on: number; rate: number };

export class Light {
  private readonly at = { x: 0.5, y: 0.35 };
  private on = RESTING;
  private placed = false;
  /** This frame's light, in the canvas's uv, and last frame's. */
  private readonly uv = { x: 0.5, y: 0.35 };
  private readonly last = { x: -1, y: -1, on: -1 };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly source: () => LightSource,
  ) {}

  /** Joins the page's inputs; returns the leave. */
  listen(): () => void {
    return join();
  }

  /** Eases on by `dt` seconds; true if the light moved in this canvas. */
  step(dt: number): boolean {
    const target = this.target();
    if (!this.placed && target.on > RESTING) {
      // Its first aim: start there, not glide in from the middle.
      this.at.x = target.x;
      this.at.y = target.y;
      this.placed = true;
    }
    const k = 1 - Math.exp(-dt * target.rate);
    this.at.x += (target.x - this.at.x) * k;
    this.at.y += (target.y - this.at.y) * k;
    this.on += (target.on - this.on) * (1 - Math.exp(-dt * 5));

    const box = this.canvas.getBoundingClientRect();
    this.uv.x =
      (this.at.x * window.innerWidth - box.left) / Math.max(box.width, 1);
    this.uv.y =
      (this.at.y * window.innerHeight - box.top) / Math.max(box.height, 1);
    const moved =
      Math.abs(this.uv.x - this.last.x) + Math.abs(this.uv.y - this.last.y) >
        2e-4 || Math.abs(this.on - this.last.on) > 2e-3;
    if (moved) Object.assign(this.last, { ...this.uv, on: this.on });
    return moved;
  }

  /** Sets `u_light` and `u_lightOn` on the program in use. */
  apply(gl: WebGL2RenderingContext, program: Program): void {
    gl.uniform2f(program.uniform('u_light'), this.uv.x, this.uv.y);
    gl.uniform1f(program.uniform('u_lightOn'), this.on);
  }

  private target(): Target {
    const source = this.source();
    const { pointer, tilt } = inputs;
    const rest: Target = { ...this.at, on: RESTING, rate: 10 };
    const byPointer: Target = pointer.seen
      ? {
          x: pointer.x,
          y: pointer.y,
          on: pointer.inside ? 1 : RESTING,
          rate: 10,
        }
      : rest;
    const byTilt: Target = tilt.seen
      ? { x: tilt.x, y: tilt.y, on: 1, rate: 6 }
      : rest;
    if (source === 'off') return { ...this.at, on: 0, rate: 10 };
    if (typeof source === 'object') return { ...source, on: 1, rate: 10 };
    if (source === 'pointer') return byPointer;
    if (source === 'tilt') return byTilt;
    if (finePointer()) return byPointer;
    const touching = performance.now() - pointer.touchedAt < TOUCH_HOLD;
    if (touching) return { ...byPointer, on: 1 };
    if (tilt.seen) return byTilt;
    return pointer.seen ? { ...byPointer, on: 0.8 } : rest;
  }
}
