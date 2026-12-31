import type { Box, Lesson } from '../../../../../shared/story/index.ts';
import {
  agent,
  label,
  pill,
  row,
  shape,
  table,
  TODO,
} from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const store = (put: Partial<Box> = {}) => table([0, 62], [330, 180], put);
const gate = (text: string, put: Partial<Box> = {}) =>
  shape('gate', [0, -58], [330, 38], {
    radius: 19,
    fill: 'strong',
    ink: 'onStrong',
    text,
    size: 17,
    weight: 700,
    align: 'center',
    layer: 6,
    ...put,
  });
const RED = { fill: 'stop', ink: 'white' } as const;
const GREEN = { fill: 'order', ink: 'dark' } as const;
const CHECKS = 'Compared with the snapshot';

const copies = [1, 2].flatMap((version) => {
  const x = version === 1 ? -80 : 80;
  const lines = [`Task v${version}`, 'Title', 'Done', 'Project'];
  return [
    shape(`copy${version}`, [x, 43], [146, 112], {
      fill: 'card',
      line: 'grey',
      thick: 2,
      layer: 3,
    }),
    ...lines.slice(0, version + 2).map((text, i) =>
      label(`copy${version}.${i}`, text, [x, 6 + i * 25], {
        size: i ? 15 : 17,
        weight: i ? 600 : 700,
        ink: i ? 'quiet' : 'ink',
      }),
    ),
  ];
});
const saved = (put: Partial<Box> = {}) =>
  TODO.map(({ id, text }, i) =>
    row(id, text, [0, 12 + i * 50], [296, 42], put),
  );
const edited = (x: number) =>
  pill('edited', 'Title → Name', [x, -118], 150, { ...RED, size: 17 });
const added = (y: number) => ({
  ...pill('added', '+ Task v3', [80, y], 132, GREEN),
  height: 38,
});

export const aWrongChange: Lesson = {
  id: 'a-wrong-change',
  name: 'A wrong change',
  asks: 'What if a change is wrong?',
  script,
  voice,
  beats: [
    {
      on: 'wrong',
      shows: [store(), ...saved(), gate('Deploy'), agent([0, -122])],
    },
    {
      on: 'wrong.refused-0.2',
      shows: [store(), ...saved(), gate('Refused', RED), agent([0, -108])],
    },
    {
      on: 'wrong.data',
      shows: [
        store({ line: 'order' }),
        ...saved(),
        gate('Refused', RED),
        agent([0, -122]),
      ],
    },
    {
      on: 'rename',
      shows: [store(), ...saved(), gate('Deploy'), agent([-90, -118])],
    },
    {
      on: 'rename.renames',
      shows: [
        store(),
        ...saved(),
        gate('Deploy'),
        agent([-90, -118]),
        { ...edited(68), from: 'agent' },
      ],
    },
    {
      on: 'rename.still',
      shows: [
        store(),
        ...saved({ line: 'user', thick: 3 }),
        gate('Deploy'),
        agent([-90, -118]),
        edited(68),
      ],
    },
    {
      on: 'compare',
      shows: [store(), ...saved(), gate('Deploy'), edited(0)],
      into: { agent: 'edited' },
    },
    {
      on: 'compare.compared',
      shows: [store(), ...saved(), gate(CHECKS), edited(0)],
    },
    {
      on: 'compare.snapshot',
      shows: [store(), ...copies, gate(CHECKS), edited(0)],
    },
    { on: 'stop', shows: [store(), ...copies, gate(CHECKS), edited(-80)] },
    {
      on: 'stop.stops-0.1',
      shows: [store(), ...copies, gate('Refused', RED), edited(-80)],
    },
    {
      on: 'stop.told',
      shows: [
        store(),
        ...copies,
        gate('Version one has no title', RED),
        agent([-90, -118]),
      ],
      into: { edited: 'agent' },
    },
    {
      on: 'stop.tasks',
      shows: [
        store({ line: 'order' }),
        ...saved(),
        gate('Version one has no title', RED),
        agent([-90, -118]),
      ],
    },
    {
      on: 'right',
      shows: [store(), ...copies, gate(CHECKS), agent([-90, -118])],
    },
    {
      on: 'right.three',
      shows: [
        store(),
        ...copies,
        gate(CHECKS),
        agent([-90, -118]),
        { ...added(-118), from: 'agent' },
      ],
    },
    {
      on: 'right.ordinary',
      shows: [
        store(),
        ...copies,
        gate(CHECKS, GREEN),
        agent([-90, -118]),
        added(-118),
      ],
    },
    {
      on: 'right.goes',
      shows: [
        store(),
        ...copies,
        gate(CHECKS, GREEN),
        agent([-90, -118]),
        added(126),
      ],
    },
  ],
};
