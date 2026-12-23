import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps, StoryRecord } from '@kestack/kabuki/fake/types';
import { App } from '../index.ts';

const story = (play: (s: Steps<typeof App>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(App, {}), play)));

describe('Checking', () => {
  it('watches who is signed in, from the start', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Checking' });
      expect(s.running.map(({ name }) => name)).toEqual(['accounts']);
    }));

  it('shows the Computers of the User signed in', () =>
    story((s) => {
      s.send({ _tag: 'SignedInSeen', name: 'Ada' });
      expect(s.state).toEqual({ _tag: 'SignedIn', name: 'Ada' });
      expect(Object.keys(s.children)).toEqual(['apps', 'computers']);
    }));
});

describe('SignedOut', () => {
  it('leaves for the sign-in page when asked, once', () =>
    story((s) => {
      s.send({ _tag: 'SignedOutSeen' })
        .send({ _tag: 'SignInAsked' })
        .send({ _tag: 'SignInAsked' });
      expect(s.state).toEqual({ _tag: 'SigningIn' });
      expect(s.running.map(({ name }) => name)).toEqual(['accounts', 'signIn']);
    }));
});

describe('SigningIn', () => {
  it('shows the Computers once signed in', () =>
    story((s) => {
      s.send({ _tag: 'SignedOutSeen' })
        .send({ _tag: 'SignInAsked' })
        .send({ _tag: 'SignedInSeen', name: 'Ada' });
      expect(s.state).toEqual({ _tag: 'SignedIn', name: 'Ada' });
    }));

  it('says why a sign-in failed, and lets the User try again', () =>
    story((s) => {
      s.send({ _tag: 'SignedOutSeen' })
        .send({ _tag: 'SignInAsked' })
        .resolve('signIn', { _tag: 'SignInEnded', why: 'It broke' });
      expect(s.state).toEqual({ _tag: 'SignedOut', why: 'It broke' });
      s.send({ _tag: 'SignInAsked' });
      expect(s.state).toEqual({ _tag: 'SigningIn' });
    }));
});

describe('SignedIn', () => {
  it('goes back to signed out when the sign-in ends', () =>
    story((s) => {
      s.send({ _tag: 'SignedInSeen', name: 'Ada' }).send({
        _tag: 'SignedOutSeen',
      });
      expect(s.state).toEqual({ _tag: 'SignedOut', why: null });
      expect(Object.keys(s.children)).toEqual([]);
    }));
});

describe('in any order', () => {
  const holds = {
    workers: {
      signIn: [
        { _tag: 'SignInEnded' as const, why: null },
        { _tag: 'SignInEnded' as const, why: 'It broke' },
      ],
    },
    invariant: ({ state, children }: StoryRecord<typeof App>) =>
      (state._tag === 'SignedIn') === 'computers' in children &&
      (state._tag === 'SignedIn') === 'apps' in children,
  };

  it('places the Computers only while signed in, in every Story of eight steps', () => {
    expect(Story.explore(App, {}, { ...holds, depth: 8 })).toEqual({
      states: expect.any(Number),
      closed: true,
    });
  });

  it('places the Computers only while signed in, in generated Stories', () =>
    Effect.runPromise(Story.check(App, {}, { ...holds, runs: 200 })));
});
