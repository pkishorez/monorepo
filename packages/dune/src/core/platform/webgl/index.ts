/*
 * WebGL2 plumbing with no opinion about effects: programs, one fullscreen
 * triangle, textures and render targets.
 */
export { ShaderError, createProgram, createTriangle } from './program.ts';
export { createTexture } from './texture.ts';
export { createTarget, deleteTarget } from './target.ts';
export type { Program } from './program.ts';
export type { Target } from './target.ts';
