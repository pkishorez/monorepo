import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import type { TabClient } from '../../../../../rpc/contract/index.ts';
import { Sessions } from '../index.ts';
import type { Line } from '../../../../../rpc/contract/index.ts';

const client = {} as TabClient;

const line = (id: string, name: string): Line => ({
  id,
  name,
  app: 'Diary',
  kind: 'Page',
  isOnFakes: false,
  environment: 'localhost:5173',
  url: 'http://localhost:5173/',
  origin: null,
  connectedAt: 0,
  client,
});

const DIARY = line('first', 'diary');
const DIARY_AGAIN = line('second', 'diary');
const SHOP = line('third', 'shop');

const story = (play: (s: Steps<typeof Sessions>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Sessions), play)));

describe('Sessions', () => {
  it('opens one Session per name, from the first line that dials with it', () =>
    story((s) => {
      s.send({ _tag: 'Opened', line: DIARY })
        .send({ _tag: 'Opened', line: DIARY_AGAIN })
        .send({ _tag: 'Opened', line: SHOP });
      expect(s.model.sessions).toEqual([
        { name: 'diary', first: DIARY },
        { name: 'shop', first: SHOP },
      ]);
      expect(Object.keys(s.children.sessions ?? {})).toHaveLength(2);
    }));

  it('lets a name go once its Session is gone, so the next line opens it anew', () =>
    story((s) => {
      s.send({ _tag: 'Opened', line: DIARY });
      s.childEmit('sessions', 'diary', { _tag: 'Went' });
      expect(s.model.sessions).toEqual([]);
      s.send({ _tag: 'Opened', line: DIARY_AGAIN });
      expect(s.model.sessions).toEqual([{ name: 'diary', first: DIARY_AGAIN }]);
    }));

  it('keeps one Session per name in every Story, and runs out of new ones', () => {
    expect(
      Story.explore(
        Sessions,
        {},
        {
          messages: [
            { _tag: 'Opened', line: DIARY },
            { _tag: 'Opened', line: DIARY_AGAIN },
            { _tag: 'Opened', line: SHOP },
            { _tag: 'Went', name: 'diary' },
            { _tag: 'Went', name: 'shop' },
          ],
          invariant: ({ model }) => {
            const names = model.sessions.map(({ name }) => name);
            expect(new Set(names).size).toBe(names.length);
          },
          depth: 10,
        },
      ),
    ).toEqual({ states: 8, closed: true });
  });
});
