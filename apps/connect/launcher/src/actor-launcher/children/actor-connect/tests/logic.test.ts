import { Duration, Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { Connect } from '../index.ts';
import { restartWaitOf } from '../shared/index.ts';

const mounted = {
  input: {
    version: '1.4.0',
    file: 'connect-server-1.4.0',
    launcher: 'http://127.0.0.1:1',
    key: 'the-key',
    restartAfter: 200,
  },
};

const CRASHED = 'Connect stopped by itself (1)';
const MOST_TRIES = 9;

const story = (play: (s: Steps<typeof Connect>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Connect, mounted), play)),
  );

const changed = (status: string, why: string | null = null) =>
  ({
    _tag: 'Changed',
    status: { version: '1.4.0', status, why },
  }) as const;

const fails = (s: Steps<typeof Connect>) =>
  s
    .resolve('run', { _tag: 'Ended', why: CRASHED })
    .emitted(changed('Failed', CRASHED));

const startsAgain = (s: Steps<typeof Connect>) =>
  s.resolve('restart', { _tag: 'RestartDue' }).emitted(changed('Starting'));

describe('Starting', () => {
  it('runs Connect, and says so once it started', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Starting', tries: 0 });
      s.expectRunning('run', '0');
      s.resolve('run', { _tag: 'Started' }).emitted(changed('Running'));
      expect(s.state._tag).toBe('Running');
      s.expectRunning('run', '0');
    }));
});

describe('Failed', () => {
  it('says why a start ended, waits, and starts it again', () =>
    story((s) => {
      fails(s);
      expect(s.state).toEqual({ _tag: 'Failed', tries: 1, why: CRASHED });
      expect(s.running).toEqual([{ kind: 'worker', name: 'restart' }]);
      startsAgain(s);
      expect(s.state).toEqual({ _tag: 'Starting', tries: 1 });
      s.expectRunning('run', '1');
    }));

  it('counts a Connect that ends soon after it started as one more try', () =>
    story((s) => {
      s.resolve('run', { _tag: 'Started' }).emitted(changed('Running'));
      fails(s);
      expect(s.state).toMatchObject({ _tag: 'Failed', tries: 1 });
    }));

  it('stops counting once it waits the longest, an hour, between tries', () =>
    story((s) => {
      for (let tried = 1; tried <= MOST_TRIES + 2; tried++)
        startsAgain(fails(s));
      expect(s.state).toEqual({ _tag: 'Starting', tries: MOST_TRIES });
      expect(
        restartWaitOf({
          model: s.model,
          state: { ...s.state, tries: MOST_TRIES - 1 },
        }),
      ).toBeLessThan(Duration.toMillis('1 hour'));
      expect(restartWaitOf(s)).toBe(Duration.toMillis('1 hour'));
    }));
});

describe('in any order', () => {
  const workers = {
    run: [{ _tag: 'Started' }, { _tag: 'Ended', why: CRASHED }],
    restart: [{ _tag: 'RestartDue' }],
  } as const;

  const rules = {
    workers,
    invariant: ({ state, running }) => {
      expect(state.tries).toBeLessThanOrEqual(MOST_TRIES);
      expect(running).toEqual(
        state._tag === 'Failed'
          ? [{ kind: 'worker', name: 'restart' }]
          : [{ kind: 'worker', name: 'run', key: `${state.tries}` }],
      );
    },
    transition: ({ before, message, after }) => {
      expect(after.state.tries).toBeGreaterThanOrEqual(before.state.tries);
      if (after.state._tag === 'Failed') expect(message._tag).toBe('Ended');
      if (after.state._tag === 'Running')
        expect(before.state._tag).toBe('Starting');
    },
  } satisfies Omit<ExploreOptions<typeof Connect>, 'depth'>;

  it('keeps its rules in every Story, and runs out of new ones', () => {
    expect(
      Story.explore(Connect, mounted, { ...rules, messages: [], depth: 40 }),
    ).toEqual({ states: 29, closed: true });
  });

  it('keeps its rules in generated Stories, whatever each Message holds', () =>
    Effect.runPromise(Story.check(Connect, mounted, { ...rules, runs: 300 })));
});
