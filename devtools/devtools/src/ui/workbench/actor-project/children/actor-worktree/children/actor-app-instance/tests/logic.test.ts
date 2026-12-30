import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps, StoryRecord } from '@kestack/kabuki/fake/types';
import { AppInstance } from '../index.js';

const mounted = {
  props: {
    project: 'monorepo',
    worktree: 'feat-workbench',
    instance: 'auth-fake',
  },
};

const story = (play: (s: Steps<typeof AppInstance>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(AppInstance, mounted), play)),
  );

const DOWN = { _tag: 'Refused', message: 'DevTools isn’t running.' } as const;

const commands = {
  startThenShow: [DOWN],
  deleteThenLeave: [DOWN],
  keepSecrets: [DOWN, { _tag: 'SecretsKept', way: 'google' }],
} as const;

const invariant = ({ state }: StoryRecord<typeof AppInstance>) =>
  state._tag === 'Idle';

describe('AppInstance', () => {
  it('starts this Instance, never taking an address over unasked', () =>
    story((s) => {
      s.send({ _tag: 'Started' });
      expect(s.running).toContainEqual(
        expect.objectContaining({
          name: 'startThenShow',
          args: expect.objectContaining({
            what: { _tag: 'Instance', name: 'auth-fake' },
            takeOver: false,
            shown: 'auth-fake',
          }),
        }),
      );
      s.expectRunning('startThenShow');
    }));

  it('builds it again when asked to', () =>
    story((s) => {
      s.send({ _tag: 'Rebuilt' });
      expect(s.running).toContainEqual(
        expect.objectContaining({
          name: 'startThenShow',
          args: expect.objectContaining({ rebuild: true, takeOver: false }),
        }),
      );
      s.expectRunning('startThenShow');
    }));

  it('says why a start was refused, until the next start', () =>
    story((s) => {
      s.send({ _tag: 'Started' }).resolve('startThenShow', DOWN);
      expect(s.model.refused?.message).toBe(DOWN.message);
      s.send({ _tag: 'Started' });
      expect(s.model.refused).toBeNull();
      s.expectRunning('startThenShow');
    }));

  it('deletes it, and says why when it could not', () =>
    story((s) => {
      s.send({ _tag: 'Deleted' }).resolve('deleteThenLeave', DOWN);
      expect(s.model.refused?.message).toBe(DOWN.message);
    }));

  it('starts once the secrets are kept', () =>
    story((s) => {
      s.send({ _tag: 'SecretsKept', way: 'google' }).expectRunning(
        'startThenShow',
      );
    }));

  it('goes back to the app from a Kabuki Session opened in it', () =>
    story((s) => {
      s.send({ _tag: 'Returned' }).expectRunning('replace');
    }));

  it('asks nothing while the apps are still loading, in generated Stories', () =>
    Effect.runPromise(
      Story.check(AppInstance, mounted, { invariant, commands }),
    ));

  it('asks nothing while the apps are still loading, in every Story of three steps: never closed, as each start asked for is one more running', () => {
    expect(
      Story.explore(AppInstance, mounted, {
        invariant,
        commands,
        messages: [
          { _tag: 'Started' },
          { _tag: 'Stopped' },
          { _tag: 'Deleted' },
          { _tag: 'WaySwitched', way: 'google' },
          { _tag: 'SecretsKept', way: 'google' },
          { _tag: 'TakeOverConfirmed' },
          { _tag: 'Dismissed' },
          DOWN,
        ],
        depth: 3,
      }).closed,
    ).toBe(false);
  });
});
