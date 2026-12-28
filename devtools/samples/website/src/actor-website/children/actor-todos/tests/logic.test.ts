import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Todos } from '../index.ts';

const mounted = { input: { account: 'ada' } };

const WHY = 'Todos can’t be reached';
const FAILED = { _tag: 'ChangeFailed', why: WHY } as const;
const CHANGED = { _tag: 'Changed' } as const;

const story = (play: (s: Steps<typeof Todos>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Todos, mounted), play)),
  );

describe('Todos', () => {
  it('adds what was typed, without the spaces around it', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: '  Buy milk ' })
        .send({ _tag: 'AddConfirmed' })
        .expectRunning('add');
      expect(s.state).toEqual({ _tag: 'Saving', title: 'Buy milk' });
      s.resolve('add', CHANGED);
      expect(s.state).toEqual({ _tag: 'Listing' });
    }));

  it('adds nothing for a blank title', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: '  ' })
        .send({ _tag: 'AddConfirmed' });
      expect(s.running).toEqual([]);
    }));

  it('keeps what was typed when it was not saved, and says why', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'TitleChanged', title: 'Buy milk' })
        .send({ _tag: 'AddConfirmed' })
        .resolve('add', FAILED);
      expect(s.state).toEqual({
        _tag: 'Adding',
        title: 'Buy milk',
        problem: WHY,
      });
    }));

  it('asks before it removes them all, and again when that failed', () =>
    story((s) => {
      s.send({ _tag: 'RemoveOpened' });
      expect(s.running).toEqual([]);
      s.send({ _tag: 'RemoveConfirmed' }).resolve('removeAll', FAILED);
      expect(s.state).toEqual({ _tag: 'AskingToRemove', problem: WHY });
    }));

  it('changes something only once asked, in every order of events', () => {
    expect(
      Story.explore(Todos, mounted, {
        workers: { add: [CHANGED, FAILED], removeAll: [CHANGED, FAILED] },
        invariant: ({ state, running }) => {
          const names = running.map(({ name }) => name);
          return (
            names.includes('add') === (state._tag === 'Saving') &&
            names.includes('removeAll') === (state._tag === 'Removing')
          );
        },
        depth: 20,
      }),
    ).toMatchObject({ closed: true });
  });
});
