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
