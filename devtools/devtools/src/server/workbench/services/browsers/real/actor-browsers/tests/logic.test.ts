import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Browsers } from '../index.js';
import type { Chosen } from '../index.js';

const chosen = (number: number): Chosen => ({
  id: `browser-${number}.web.main.shop`,
  folder: '/shop/.workbench/web',
  number,
  kind: 'Chrome',
  url: 'https://web',
  port: 1,
  scenario: null,
  profile: `/browsers/${number}`,
  log: `/browsers/${number}.log`,
});

it('holds one browser for a name until it is gone', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(Browsers), (s) => {
        s.send({ _tag: 'Chose', chosen: chosen(1) })
          .send({ _tag: 'Chose', chosen: chosen(1) })
          .send({ _tag: 'Chose', chosen: chosen(2) });
        expect(s.model.browsers.map(({ number }) => number)).toEqual([1, 2]);
        s.childEmit('browsers', chosen(1).id, { _tag: 'Went' });
        expect(s.model.browsers).toEqual([chosen(2)]);
        expect(Object.keys(s.children.browsers ?? {})).toHaveLength(1);
      }),
    ),
  ));
