/*
 * @kestack/dune: real, interactive HTML drawn into a canvas and lit by
 * shaders. Everything here works without React; `@kestack/dune/react`
 * wraps it in components.
 */
export { defineEffect, num, color } from './effect/define/index.ts';
export { lighting } from './effect/library/lighting/index.ts';
export { Engine } from './engine/index.ts';
export {
  canvasAttributes,
  detect,
  drawableAttributes,
} from './platform/html-in-canvas/index.ts';
export { ShaderError } from './platform/webgl/index.ts';
export {
  requestTilt,
  tiltState,
  watchTiltState,
} from './platform/tilt/index.ts';
export type {
  ColorParam,
  Effect,
  EffectDefinition,
  EffectInstance,
  EffectSpec,
  NumberParam,
  Param,
  ParamSpecs,
  ParamValues,
} from './effect/define/index.ts';
export type {
  EngineOptions,
  Lamp,
  LightSource,
  Stats,
} from './engine/index.ts';
export type { TiltState } from './platform/tilt/index.ts';
export type { Api } from './platform/html-in-canvas/index.ts';
