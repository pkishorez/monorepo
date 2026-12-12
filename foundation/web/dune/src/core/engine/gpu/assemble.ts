import type { EffectDefinition } from '../../effect/index.ts';
import { COLOUR } from './colour.glsl.ts';
import { INPUTS } from './inputs.glsl.ts';
import { NOISE } from './noise.glsl.ts';
import { READ } from './read.glsl.ts';
import { SHAPES } from './shapes.glsl.ts';

const PRELUDE = `${INPUTS}${READ}${COLOUR}${NOISE}${SHAPES}
in vec2 v_uv;
out vec4 fragColor;
`;

const paramsBlock = (definition: EffectDefinition): string => {
  const fields = Object.entries(definition.params).map(
    ([key, param]) => `  ${param.kind === 'color' ? 'vec3' : 'float'} ${key};`,
  );
  if (fields.length === 0) fields.push('  float _unused;');
  return `struct Params {\n${fields.join('\n')}\n};\nuniform Params p;\n`;
};

const shader = (
  definition: EffectDefinition,
  code: string | undefined,
  entry: string,
): string =>
  `${PRELUDE}\n${paramsBlock(definition)}\n${code ?? ''}\n` +
  `void main() { fragColor = ${entry}(v_uv); }\n`;

export const effectShader = (definition: EffectDefinition): string =>
  shader(definition, definition.glsl, 'effect');

export const memoryShader = (definition: EffectDefinition): string =>
  shader(definition, definition.memory, 'update');

export const prepareShader = (definition: EffectDefinition): string =>
  shader(definition, definition.prepare, 'prepare');

export const PASSTHROUGH = /* glsl */ `vec4 effect(vec2 uv) { return source(uv); }`;

export const isAnimated = (definition: EffectDefinition): boolean =>
  definition.memory !== undefined || /\bu_(time|delta)\b/.test(definition.glsl);
