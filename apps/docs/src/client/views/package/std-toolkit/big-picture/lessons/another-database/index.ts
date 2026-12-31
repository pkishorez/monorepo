import type { Box, Lesson } from '../../../../../shared/story/index.ts';
import { label, shape } from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const DATABASES = [
  ['sqlite', 'SQLite', 'order'],
  ['memory', 'Memory', 'grey'],
  ['dynamo', 'DynamoDB', 'address'],
] as const;
type Name = (typeof DATABASES)[number][0];

const bar = (id: string, text: string, y: number, put: Partial<Box> = {}) =>
  shape(id, [0, y], [320, 60], {
    radius: 20,
    text,
    size: 21,
    weight: 720,
    align: 'center',
    layer: 3,
    ...put,
  });
const code = (put: Partial<Box> = {}) =>
  bar('code', 'Your code', -112, {
    fill: 'card',
    line: 'hair',
    shadow: 1,
    ...put,
  });
const toolkit = (put: Partial<Box> = {}) =>
  bar('toolkit', 'std-toolkit', -42, { fill: 'user', ink: 'dark', ...put });

const running = (inUse: Name, put: Partial<Box> = {}) => {
  const spare = DATABASES.filter(([id]) => id !== inUse);
  return DATABASES.map((one) => {
    const [id, text, colour] = one;
    return id === inUse
      ? bar(id, text, 28, { fill: colour, ink: 'dark', layer: 5, ...put })
      : shape(id, [spare.indexOf(one) ? 82 : -82, 116], [156, 56], {
          radius: 18,
          fill: 'inner',
          line: 'grey',
          ink: 'quiet',
          text,
          size: 17,
          weight: 680,
          align: 'center',
          layer: 4,
        });
  });
};
const LIT = { line: 'strong', thick: 3.5 } as const;
const empty = label('empty', 'Empty', [116, 28], {
  size: 15,
  ink: 'dark',
  layer: 8,
});
const layer = label('layer', 'Layer', [118, 28], {
  size: 16,
  ink: 'dark',
  layer: 8,
});
const effect = label('effect', 'Effect', [116, -42], {
  size: 16,
  ink: 'dark',
});

export const anotherDatabase: Lesson = {
  id: 'another-database',
  name: 'Another database',
  asks: 'How do I change the database?',
  script,
  voice,
  beats: [
    { on: 'swap', shows: [code(), toolkit(), ...running('sqlite')] },
    {
      on: 'swap.one',
      shows: [code(), toolkit(), ...running('sqlite', LIT)],
    },
    { on: 'part', shows: [code(), toolkit(), ...running('sqlite')] },
    { on: 'part.code', shows: [code(LIT), toolkit(), ...running('sqlite')] },
    {
      on: 'part.stdtoolkit',
      shows: [code(LIT), toolkit(LIT), ...running('sqlite')],
    },
    {
      on: 'part.sqlite:2',
      shows: [code(), toolkit(LIT), ...running('sqlite', LIT)],
    },
    { on: 'test', shows: [code(), toolkit(), ...running('sqlite')] },
    { on: 'test.memory-0.3', shows: [code(), toolkit(), ...running('memory')] },
    {
      on: 'test.empty',
      shows: [code(), toolkit(), ...running('memory'), empty],
    },
    { on: 'online', shows: [code(), toolkit(), ...running('memory')] },
    {
      on: 'online.dynamodb-0.3',
      shows: [code(), toolkit(), ...running('dynamo')],
    },
    {
      on: 'online.empty',
      shows: [code(), toolkit(), ...running('dynamo'), empty],
    },
    {
      on: 'effect.effect',
      shows: [code(), toolkit(), effect, ...running('dynamo')],
    },
    {
      on: 'effect.layer',
      shows: [code(), toolkit(), effect, ...running('dynamo', LIT), layer],
    },
    {
      on: 'effect.swap',
      shows: [code(), toolkit(), effect, ...running('sqlite', LIT), layer],
    },
  ],
};
