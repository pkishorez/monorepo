import type { Box, Topic } from '../../../../shared/story/index.ts';
import { label, shape } from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const DATABASES = [
  ['dynamo', 'DynamoDB', 'address'],
  ['sqlite', 'SQLite', 'order'],
  ['indexed', 'IndexedDB', 'grey'],
  ['memory', 'Memory', 'grey'],
] as const;
type Name = (typeof DATABASES)[number][0];

const code = (put: Partial<Box> = {}) =>
  shape('code', [0, -100], [330, 84], {
    radius: 24,
    fill: 'card',
    line: 'hair',
    shadow: 1,
    text: 'Your code',
    size: 24,
    weight: 720,
    align: 'center',
    layer: 3,
    ...put,
  });
const layer = shape('layer', [0, -24], [330, 52], {
  fill: 'user',
  ink: 'dark',
  text: 'std-toolkit',
  size: 20,
  weight: 720,
  align: 'center',
  layer: 3,
});
const MIDDLE = [-112, 0, 112];
const database = (
  [id, text, colour]: (typeof DATABASES)[number],
  at: readonly [x: number, y: number],
  size: readonly [width: number, height: number],
  isLit: boolean,
  put: Partial<Box> = {},
) =>
  shape(id, at, size, {
    fill: isLit ? colour : 'inner',
    ink: isLit ? 'dark' : 'ink',
    ...(!isLit && { line: 'grey' }),
    text,
    size: 17,
    weight: 700,
    align: 'center',
    layer: 4,
    ...put,
  });
const lit = (count: number) =>
  DATABASES.slice(0, Math.max(3, count)).map((one, i) =>
    i < 3
      ? database(one, [MIDDLE[i]!, 60], [106, 92], i < count)
      : database(one, [0, 129], [330, 34], true),
  );
const effect = label('layer.effect', 'Effect', [120, -24], {
  size: 16,
  ink: 'dark',
  on: 'effect.effect',
});
const running = (inUse: Name) => {
  const others = DATABASES.filter(([id]) => id !== inUse);
  return [
    layer,
    effect,
    ...DATABASES.map((one) =>
      one[0] === inUse
        ? database(one, [0, 36], [330, 52], true, { size: 20, layer: 5 })
        : database(one, [MIDDLE[others.indexOf(one)]!, 112], [106, 56], true),
    ),
  ];
};

export const anyDatabase: Topic = {
  id: 'any-database',
  name: 'Any database',
  asks: 'Which database does it use?',
  script,
  voice,
  beats: [
    { on: 'any', shows: [code(), ...lit(0)] },
    { on: 'any.layer', shows: [code(), layer, ...lit(0)] },
    { on: 'names.dynamodb', shows: [code(), layer, ...lit(1)] },
    { on: 'names.sqlite', shows: [code(), layer, ...lit(2)] },
    { on: 'names.indexeddb', shows: [code(), layer, ...lit(3)] },
    { on: 'names.memory', shows: [code(), layer, ...lit(4)] },
    { on: 'effect', shows: [code(), layer, effect, ...lit(4)] },
    { on: 'effect.sqlite', shows: [code(), ...running('sqlite')] },
    { on: 'swap.dynamodb', shows: [code(), ...running('dynamo')] },
    {
      on: 'swap.code',
      shows: [code({ line: 'order', thick: 4 }), ...running('dynamo')],
    },
  ],
};
