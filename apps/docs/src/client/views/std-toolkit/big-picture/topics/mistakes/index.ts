import type { Box, Script, Topic } from '../../../../shared/story/index.ts';
import { agent, label, pill, row, shape, table } from '../../shared/index.ts';
import told from './script.json' with { type: 'json' };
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
    shape(`copy${version}`, [x, 48], [146, 122], {
      fill: 'card',
      line: 'grey',
      thick: 2,
      on: 'stops.snapshot',
      layer: 3,
    }),
    ...lines.slice(0, version + 2).map((text, i) =>
      label(`copy${version}.${i}`, text, [x, 8 + i * 26], {
        size: i ? 15 : 17,
        weight: i ? 600 : 700,
        ink: i ? 'quiet' : 'ink',
        on: 'stops.snapshot',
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

export const mistakes: Topic = {
  id: 'mistakes',
  name: 'Mistakes',
  script: told as unknown as Script,
  voice,
  beats: [
    {
      on: 'agent.end',
      says: 'It won’t get past the deploy.',
      shows: [store, gate('Deploy'), agent([0, -122])],
    },
    {
      on: 'stops.deploy',
      shows: [
        store,
        gate('Deploy', { fill: 'stop', ink: 'white' }),
        agent([0, -106]),
      ],
    },
    {
      on: 'stops.the:2',
      says: 'The table keeps a snapshot of everything you shipped,',
      tints: { snapshot: 'accent' },
      shows: [store, gate('Deploy'), ...copies],
    },
    {
      on: 'stops.and',
      says: 'and every deploy is checked against it.',
      shows: [store, gate(checks), ...copies],
    },
    {
      on: 'fits',
      says: 'Something new fits.',
      tints: { fits: 'green' },
      shows: [store, gate(checks), ...copies, added(-112)],
    },
    {
      on: 'fits.fits-0.1',
      shows: [gate(checks, { fill: 'order', ink: 'dark' }), ...passed],
    },
    {
      on: 'fits.changing',
      says: 'Changing what you shipped is refused,',
      tints: { refused: 'bad' },
      shows: [gate(checks), ...passed, edited],
    },
    { on: 'fits.refused-0.1', shows: [refused, ...passed, edited] },
    {
      on: 'fits.before',
      says: 'before any data is touched.',
      shows: [
        { ...store, line: 'order' },
        refused,
        ...['Buy milk', 'Call Ada', 'Pay rent'].map((text, i) =>
          row(`safe${i}`, text, [0, 12 + i * 50], [296, 42]),
        ),
      ],
    },
  ],
};
