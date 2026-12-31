import type { Script, Topic } from '../../../../shared/story/index.ts';
import { pill, row, shape, table } from '../../shared/index.ts';
import told from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const TASKS = [
  { id: 'milk', text: 'Buy milk', day: 'Fri' },
  { id: 'ada', text: 'Call Ada', day: 'Mon' },
  { id: 'rent', text: 'Pay rent', day: 'Wed' },
];

const rows = (order: readonly string[], isIndexed: boolean) =>
  TASKS.flatMap(({ id, text, day }) => {
    const y = -2 + order.indexOf(id) * 58;
    return [
      row(id, text, [0, y], [296, 50]),
      shape(`${id}.day`, [108, y], [60, 32], {
        radius: 16,
        fill: isIndexed ? 'address' : 'inner',
        ink: isIndexed ? 'dark' : 'ink',
        text: day,
        size: 15,
        weight: 680,
        align: 'center',
        layer: 4,
      }),
    ];
  });
const written = rows(['milk', 'ada', 'rent'], false);
const store = table([0, 44], [330, 218]);
const ask = (y: number) =>
  pill('ask', 'Tasks by due date', [0, y], 220, {
    fill: 'address',
    ink: 'dark',
    on: 'pattern.tasks',
  });

export const accessPatterns: Topic = {
  id: 'access-patterns',
  name: 'Access patterns',
  script: told as unknown as Script,
  voice,
  beats: [
    {
      on: 'find.end',
      says: 'Say, tasks by due date.',
      shows: [store, ...written, ask(-120)],
    },
    {
      on: 'pattern.you',
      says: 'You add it, and that’s all.',
      shows: [{ ...store, line: 'address' }, ...written, ask(-65)],
    },
    {
      on: 'pattern.on',
      says: 'On the next deploy, the table re-indexes its own data.',
      tints: { reindexes: 'accent' },
    },
    {
      on: 'pattern.reindexes-0.1',
      shows: [
        { ...store, line: 'address' },
        ...rows(['ada', 'rent', 'milk'], true),
        ask(-65),
      ],
    },
  ],
};
