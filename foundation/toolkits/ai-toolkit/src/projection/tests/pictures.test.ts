import { expect, it } from 'vitest';
import { project } from '../index.ts';
import type { Data } from '../index.ts';

const PNG = 'iVBORw0KGgo=';

const partsOf = (data: Data) =>
  project({
    id: '1',
    record: {
      type: 'record',
      session: 'one',
      run: 'run',
      at: 1,
      harness: 'opencode',
      version: null,
      data,
    },
  })?.parts;

it('gives the pictures a tool of OpenCode gave back, and never as text', () => {
  const content = [
    { type: 'text', text: 'Two pictures' },
    { type: 'file', mime: 'image/png', uri: `data:image/png;base64,${PNG}` },
    { type: 'file', mime: 'image/gif', uri: 'https://kestack.test/a.gif' },
    { type: 'file', mime: 'text/plain', uri: 'file:///notes.txt' },
  ];
  expect(
    partsOf({
      type: 'raw',
      record: {
        type: 'session.tool.success',
        data: { sessionID: 'one', id: 'call', content },
      },
    }),
  ).toEqual([
    {
      type: 'result',
      call: 'call',
      output: `Two pictures\n${JSON.stringify(content[3])}`,
      truncated: false,
      error: false,
      images: [
        { mediaType: 'image/png', data: PNG },
        { mediaType: 'image/gif', url: 'https://kestack.test/a.gif' },
      ],
    },
  ]);
});

it('gives the pictures of a message OpenCode took while it worked', () => {
  expect(
    partsOf({
      type: 'steered',
      native: {
        payload: {
          text: 'Look',
          files: [
            { data: PNG, mime: 'image/png', source: { type: 'inline' } },
            { data: 'eA==', mime: 'text/plain', source: { type: 'inline' } },
          ],
        },
      },
    }),
  ).toEqual([
    {
      type: 'prompt',
      text: 'Look',
      images: [{ mediaType: 'image/png', data: PNG }],
      steered: true,
    },
  ]);
});
