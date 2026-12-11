/*
 * @kestack/dune/react: the canvas as a component, lamps as elements, and
 * the hooks a page asks about them with. Effects come from `@kestack/dune`.
 */
export { HtmlCanvas, useDuneSupport } from './canvas/index.ts';
export { Lamp, useLamp } from './canvas/lamp/index.ts';
export { useTilt } from './tilt/index.ts';
export type {
  DuneSupport,
  HtmlCanvasHandle,
  HtmlCanvasProps,
} from './canvas/index.ts';
export type { LampOptions } from './canvas/lamp/index.ts';
export type { LightSource, TiltState } from '../core/index.ts';
