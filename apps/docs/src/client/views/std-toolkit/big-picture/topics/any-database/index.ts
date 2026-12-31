import type { Box, Script, Topic } from '../../../../shared/story/index.ts';
import { label, shape } from '../../shared/index.ts';
import told from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const DATABASES = [
  ['dynamo', 'DynamoDB', 'address'],
  ['sqlite', 'SQLite', 'order'],
  ['indexed', 'IndexedDB', 'grey'],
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
const databases = (lit: number, inUse?: Name) =>
  DATABASES.map(([id, text, colour], i) => {
    const isUsed = id === inUse;
    return shape(
      id,
      isUsed ? [0, 36] : [(i - 1) * 112, inUse ? 112 : 66],
      isUsed ? [330, 52] : [106, inUse ? 56 : 100],
      {
        fill: i < lit ? colour : 'inner',
        ink: i < lit ? 'dark' : 'ink',
        ...(i >= lit && { line: 'grey' }),
        text,
        size: isUsed ? 20 : 17,
        weight: 700,
        align: 'center',
        layer: isUsed ? 5 : 4,
      },
    );
  });
const effect = label('layer.effect', 'Effect', [120, -24], {
  size: 16,
  ink: 'dark',
  on: 'effect.effect',
});
const running = (on: Name) => [code(), layer, effect, ...databases(3, on)];

export const anyDatabase: Topic = {
  id: 'any-database',
  name: 'Any database',
  script: told as unknown as Script,
  voice,
  beats: [
    {
      on: 'which.end',
      says: 'Whichever you like.',
      shows: [code(), ...databases(0)],
    },
    {
      on: 'any.its',
      says: 'It’s a layer above them.',
      shows: [code(), { ...layer, on: 'any.layer' }, ...databases(0)],
    },
    {
      on: 'any.dynamo',
      says: 'DynamoDB, SQLite and IndexedDB work out of the box.',
      shows: [code(), layer, ...databases(1)],
    },
    { on: 'any.sequel', shows: [code(), layer, ...databases(2)] },
    { on: 'any.indexed', shows: [code(), layer, ...databases(3)] },
    {
      on: 'effect',
      says: 'It’s built on Effect.',
      tints: { effect: 'accent' },
      shows: [code(), layer, effect, ...databases(3)],
    },
    {
      on: 'effect.give',
      says: 'Give your app the SQLite layer, and it runs on SQLite.',
    },
    { on: 'effect.layer', shows: running('sqlite') },
    {
      on: 'effect.swap',
      says: 'Swap the layer, and your code stays the same.',
      shows: running('dynamo'),
    },
    {
      on: 'effect.code',
      shows: [
        code({ line: 'order', thick: 4 }),
        layer,
        effect,
        ...databases(3, 'dynamo'),
      ],
    },
  ],
};
