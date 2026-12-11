/*
 * @kestack/dune: real, interactive HTML drawn into a canvas and lit by
 * shaders. Everything here works without React; `@kestack/dune/react`
 * wraps it in components.
 */
export { defineEffect, num, color } from './effect/index.ts';
export { lighting } from './lighting/index.ts';
export { Engine } from './engine/index.ts';
export {
  canvasAttributes,
  detect,
  drawableAttributes,
} from './engine/snapshot/index.ts';
export { ShaderError } from './engine/gpu/index.ts';
export {
  requestTilt,
  tiltState,
  watchTiltState,
} from './engine/inputs/index.ts';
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
} from './effect/index.ts';
export type {
  EngineOptions,
  Lamp,
  LightSource,
  Stats,
} from './engine/index.ts';
export type { TiltState } from './engine/inputs/index.ts';
export type { Api } from './engine/snapshot/index.ts';
