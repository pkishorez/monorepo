import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Cli, lineOf } from '../index.ts';

const todo = {
  id: '1',
  title: 'Buy milk',
  addedWith: 'website',
  addedAt: '2026-01-01T00:00:00.000Z',
};
const SIGNED_IN = { _tag: 'SignedInAs', email: 'ada@kestack.test' } as const;
const DENIED = { _tag: 'SignInFailed', why: 'The sign-in was denied' } as const;
const SEEN = { _tag: 'TodosSeen', todos: [todo] } as const;
const ENDED = { _tag: 'SignInEnded' } as const;

const story = (play: (s: Steps<typeof Cli>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Cli), play)));

describe('Cli', () => {
  it('follows the todos once it is signed in', () =>
    story((s) => {
      expect(lineOf(s)).toBe(null);
      s.resolve('signIn', SIGNED_IN).expectRunning('watchTodos');
      expect(lineOf(s)).toBe('Signed in as ada@kestack.test.');
      s.resolve('watchTodos', SEEN);
      expect(lineOf(s)).toBe('Todos (1): Buy milk');
    }));

  it('says why a sign-in failed', () =>
    story((s) => {
      s.resolve('signIn', DENIED);
      expect(lineOf(s)).toBe('Signed out: The sign-in was denied.');
    }));

  it('stops following once its sign-in is removed', () =>
    story((s) => {
      s.resolve('signIn', SIGNED_IN).resolve('watchSignIn', ENDED);
      expect(s.running).toEqual([]);
      expect(lineOf(s)).toContain('is not signed in here any more');
    }));

  it('follows only while signed in, whatever happens in which order', () => {
    expect(
      Story.explore(
        Cli,
        {},
        {
          messages: [SIGNED_IN, DENIED, SEEN, ENDED],
          workers: {
            signIn: [SIGNED_IN, DENIED],
            watchSignIn: [ENDED],
            watchTodos: [SEEN],
          },
          invariant: ({ state, running }) =>
            running.some(({ name }) => name === 'watchTodos') ===
            (state._tag === 'Live'),
          depth: 20,
        },
      ),
    ).toMatchObject({ closed: true });
  });
});
