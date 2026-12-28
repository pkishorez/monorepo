import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Website } from '../index.ts';

const story = (play: (s: Steps<typeof Website>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Website), play)));

const seen = (active: string | null, signedIn: ReadonlyArray<string>) =>
  ({ _tag: 'AccountsSeen', active, signedIn }) as const;

const accountsShown = (s: Pick<Steps<typeof Website>, 'children'>) =>
  (s.children.todos ?? []).map(({ key }) => key);

describe('Website', () => {
  it('shows the todos of the active account, and of no other', () =>
    story((s) => {
      expect(accountsShown(s)).toEqual([]);
      s.resolve('accounts', seen('ada', ['ada', 'ben']));
      expect(accountsShown(s)).toEqual(['ada']);
      s.resolve('accounts', seen('ben', ['ada', 'ben']));
      expect(accountsShown(s)).toEqual(['ben']);
    }));

  it('forgets who left, but nobody before it knows who is signed in', () =>
    story((s) => {
      const forgets = () =>
        s.running.some(({ name }) => name === 'forgetTheRest');
      expect(forgets()).toBe(false);
      s.resolve('accounts', seen(null, []));
      expect(forgets()).toBe(true);
      expect(s.state).toEqual({ _tag: 'SignedOut' });
    }));

  it('shows todos only when signed in, in every order of events', () => {
    expect(
      Story.explore(
        Website,
        {},
        {
          workers: { accounts: [], forgetTheRest: [] },
          invariant: ({ state, children }) =>
            accountsShown({ children }).length ===
            (state._tag === 'SignedIn' ? 1 : 0),
          depth: 10,
        },
      ),
    ).toMatchObject({ closed: true });
  });
});
