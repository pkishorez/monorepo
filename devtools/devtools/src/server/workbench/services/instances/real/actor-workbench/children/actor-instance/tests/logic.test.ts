import { Arbitrary, Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { Instance } from '../index.js';
import type { Plan } from '../index.js';

const plan = (command: string): Plan => ({
  app: 'shop/api',
  project: 'shop',
  worktree: '/shop',
  folder: '/shop/api',
  log: '/shop/.workbench/api/log',
  build: 'pnpm build',
  rebuild: false,
  play: null,
  run: { _tag: 'Command', command, env: {} },
  env: {},
  secrets: {},
  address: null,
  placeName: 'api.main.shop',
  webApp: null,
  uses: [],
  waitsFor: [],
});

const FIRST = plan('first');
const SECOND = plan('second');
const mounted = { input: { plan: FIRST } };

const story = (play: (s: Steps<typeof Instance>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Instance, mounted), play)),
  );

const running = (s: Steps<typeof Instance>) => s.send({ _tag: 'Built' });

const ended = (
  s: Steps<typeof Instance>,
  run: number,
  problem: string | null,
) => s.resolve('life', `${run}`, { _tag: 'Ended', problem });

describe('Building', () => {
  it('starts at once, and runs once it is built', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Building' });
      s.expectRunning('life', '1');
      expect(running(s).state).toEqual({
        _tag: 'Running',
        isAnswering: false,
      });
      s.expectRunning('life', '1');
    }));

  it('fails with what went wrong when the build does', () =>
    story((s) => {
      ended(s, 1, 'The build failed, with code 1.');
      expect(s.state).toEqual({
        _tag: 'Failed',
        problem: 'The build failed, with code 1.',
      });
      expect(s.running).toEqual([]);
    }));

  it('is stopped, not failed, when stopped halfway', () =>
    story((s) => {
      s.send({ _tag: 'StopAsked' });
      expect(s.state).toEqual({ _tag: 'Stopping', next: null });
      ended(s, 1, null);
      expect(s.state).toEqual({ _tag: 'Stopped' });
    }));
});

describe('Running', () => {
  it('fails when it ends by itself', () =>
    story((s) => {
      running(s);
      ended(s, 1, 'It stopped by itself, with code 0.');
      expect(s.state._tag).toBe('Failed');
    }));

  it('answers a while after it runs, and waits anew after a restart', () =>
    story((s) => {
      s.send({ _tag: 'Answered' });
      expect(s.state).toEqual({ _tag: 'Building' });
      running(s).send({ _tag: 'Answered' });
      expect(s.state).toEqual({ _tag: 'Running', isAnswering: true });
      s.send({ _tag: 'StartAsked', plan: SECOND });
      ended(s, 1, null);
      expect(running(s).state).toEqual({ _tag: 'Running', isAnswering: false });
    }));

  it('restarts only once the run before is gone', () =>
    story((s) => {
      running(s).send({ _tag: 'StartAsked', plan: SECOND });
      expect(s.state).toEqual({ _tag: 'Stopping', next: SECOND });
      s.expectRunning('life', '1');
      ended(s, 1, null);
      expect(s.state).toEqual({ _tag: 'Building' });
      expect(s.model).toEqual({ plan: SECOND, run: 2 });
      s.expectRunning('life', '2');
    }));
});

describe('Stopping', () => {
  it('does the last thing asked', () =>
    story((s) => {
      running(s)
        .send({ _tag: 'StartAsked', plan: SECOND })
        .send({ _tag: 'StopAsked' });
      ended(s, 1, 'too late to matter');
      expect(s.state).toEqual({ _tag: 'Stopped' });
    }));
});

describe('Stopped and Failed', () => {
  it('start again with the new plan', () =>
    story((s) => {
      ended(s, 1, 'broken');
      s.send({ _tag: 'StartAsked', plan: SECOND });
      expect(s.model).toEqual({ plan: SECOND, run: 2 });
      expect(s.state).toEqual({ _tag: 'Building' });
      s.send({ _tag: 'StopAsked' });
      ended(s, 2, null);
      s.send({ _tag: 'StartAsked', plan: FIRST });
      expect(s.model).toEqual({ plan: FIRST, run: 3 });
      ended(s, 3, null);
    }));

  it('lets a failure be put away by stopping it', () =>
    story((s) => {
      ended(s, 1, 'broken');
      s.send({ _tag: 'StopAsked' });
      expect(s.state).toEqual({ _tag: 'Stopped' });
    }));
});

describe('in any order', () => {
  const messages = [
    { _tag: 'StartAsked', plan: SECOND },
    { _tag: 'StopAsked' },
  ] as const;

  const rules = {
    workers: {
      life: [
        { _tag: 'Ended', problem: null },
        { _tag: 'Ended', problem: 'broken' },
      ],
    },
    invariant: ({ model, state, running: works }) => {
      expect(works).toEqual(
        state._tag === 'Stopped' || state._tag === 'Failed'
          ? []
          : [{ kind: 'worker', name: 'life', key: `${model.run}` }],
      );
    },
    transition: ({ before, message, after }) => {
      if (after.model.run !== before.model.run)
        expect(
          before.state._tag === 'Stopping'
            ? message._tag === 'Ended'
            : ['Stopped', 'Failed'].includes(before.state._tag),
        ).toBe(true);
    },
  } satisfies Omit<ExploreOptions<typeof Instance>, 'depth' | 'messages'>;

  it('never has two runs at once, in Stories as long as six steps, since each restart counts up', () => {
    const explored = Story.explore(Instance, mounted, {
      ...rules,
      messages,
      depth: 6,
    });
    expect(explored.closed).toBe(false);
    expect(explored.states).toBeGreaterThan(8);
  });

  it('keeps its rules in generated Stories', () =>
    Effect.runPromise(
      Story.check(Instance, mounted, {
        ...rules,
        messages: Arbitrary.map(
          Arbitrary.schema(Schema.Boolean),
          (first) => messages[first ? 0 : 1],
        ),
        runs: 200,
      }),
    ));
});
