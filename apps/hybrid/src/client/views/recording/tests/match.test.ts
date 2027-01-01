import { expect, it } from 'vitest';
import { EMPTY } from '../../../../../plugins/transcription/index.ts';
import { matched } from '../match.ts';

const said = (text: string) =>
  text.split(' ').map((word, i) => ({
    text: word,
    atMs: i * 300,
    endMs: i * 300 + 250,
  }));
const drafted = (text: string) => ({ ...EMPTY, draft: said(text) });

it('keeps each word in its place on screen while a draft is revised', () => {
  const first = matched([], drafted('Follow the rich on left.'));
  const ids = first.map((w) => w.id);
  const next = matched(first, drafted('Follow the ridge on the left until'));
  expect(next.map((w) => w.id)).toEqual([
    ids[0],
    ids[1],
    ids[2],
    ids[3],
    6,
    ids[4],
    7,
  ]);
  expect(next[2]).toMatchObject({ text: 'ridge', spelling: 1 });
  expect(next[5]).toMatchObject({ text: 'left', spelling: 0 });
  const settled = matched(next, {
    ...EMPTY,
    words: said('Follow the ridge on the left until'),
  });
  expect(settled.map((w) => w.id)).toEqual(next.map((w) => w.id));
  expect(settled.every((w) => !w.draft)).toBe(true);
});
