import type { Box, Topic } from '../../../../shared/story/index.ts';
import { agent, label, pill, row, shape, table } from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const store = table([0, 62], [330, 180]);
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
const copies = [1, 2].flatMap((version) => {
  const x = version === 1 ? -80 : 80;
  const lines = [`Task v${version}`, 'Title', 'Done', 'Due date'];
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
const added = (y: number) =>
  pill('added', '+ Task v3', [80, y], 128, { fill: 'order', ink: 'dark' });
const edited = pill('edited', 'Title → Name', [-80, -112], 146, {
  fill: 'stop',
  ink: 'white',
  size: 17,
});
const passed = [store, ...copies, added(128)];
const checks = 'Checked against the snapshot';
const refused = gate('Refused', { fill: 'stop', ink: 'white' });

const saved = ['Buy milk', 'Call Ada', 'Pay rent'].map((text, i) =>
  row(`saved${i}`, text, [0, 12 + i * 50], [296, 42]),
);

export const mistakes: Topic = {
  id: 'mistakes',
  name: 'Mistakes',
  asks: 'What if my agent breaks the database?',
  script,
  voice,
  beats: [
    {
      on: 'stops',
      shows: [store, ...saved, gate('Deploy'), agent([0, -122])],
    },
    {
      on: 'stops.stops-0.2',
      shows: [
        store,
        ...saved,
        gate('Stopped', { fill: 'stop', ink: 'white' }),
        agent([0, -106]),
      ],
    },
    {
      on: 'stops.nothing',
      shows: [
        { ...store, line: 'order' },
        ...saved,
        gate('Stopped', { fill: 'stop', ink: 'white' }),
        agent([0, -122]),
      ],
    },
    { on: 'snap', shows: [store, ...saved, gate('Deploy')] },
    { on: 'snap.keeps', shows: [store, gate('Deploy'), ...copies] },
    { on: 'snap.compared', shows: [store, gate(checks), ...copies] },
    { on: 'fits', shows: [store, gate(checks), ...copies, added(-112)] },
    {
      on: 'fits.fits-0.1',
      shows: [
        store,
        gate(checks, { fill: 'order', ink: 'dark' }),
        ...copies,
        added(-112),
      ],
    },
    {
      on: 'fits.goes',
      shows: [gate(checks, { fill: 'order', ink: 'dark' }), ...passed],
    },
    { on: 'refuse', shows: [gate(checks), ...passed] },
    { on: 'refuse.renames', shows: [gate(checks), ...passed, edited] },
    { on: 'refuse.refused-0.1', shows: [refused, ...passed, edited] },
    {
      on: 'refuse.your:2',
      shows: [{ ...store, line: 'order' }, refused, ...saved],
    },
  ],
};
