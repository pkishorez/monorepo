/*
 * Shader programs, built and run. The WebGL2 plumbing has no opinion about
 * effects: programs, one fullscreen triangle, textures and render targets.
 * The GLSL is what every effect is written in: the inputs the engine sets,
 * and helpers for reading the HTML, colour, noise and shapes, put together
 * with an effect's own code into whole shaders.
 */
export { ShaderError, createProgram, createTriangle } from './program.ts';
export { createTexture } from './texture.ts';
export { createTarget, deleteTarget } from './target.ts';
export {
  PASSTHROUGH,
  effectShader,
  isAnimated,
  memoryShader,
  prepareShader,
} from './assemble.ts';
export { MAX_CLICKS, MAX_LAMPS } from './inputs.glsl.ts';
export type { Program } from './program.ts';
export type { Target } from './target.ts';
