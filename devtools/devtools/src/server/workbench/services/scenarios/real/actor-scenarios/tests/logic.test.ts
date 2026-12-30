import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps, StoryRecord } from '@kestack/kabuki/fake/types';
import { Scenarios } from '../index.js';
import type { Chosen } from '../index.js';

const chosen = (scenario: string): Chosen => ({
  id: `shop/main/${scenario}`,
  project: 'shop',
  worktree: 'main',
  scenario,
  name: scenario,
  path: '/shop',
  file: `scenarios/${scenario}.ts`,
  folder: `/shop/.workbench/scenarios/${scenario}`,
  since: 1,
  tree: 'a-tree',
  rebuild: false,
  setups: [],
  isAlone: false,
  oneByOne: false,
  play: 'shop/main/shop.1',
  keepOpen: false,
});

const [A, B, C] = [chosen('a'), chosen('b'), chosen('c')];

const story = (play: (s: Steps<typeof Scenarios>) => void, limit = 2) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(Scenarios, { input: { limit } }), play),
    ),
  );

const choseOne = { _tag: 'Chose', chosen: [A], now: 1 } as const;
const choseTwo = { _tag: 'Chose', chosen: [A, B], now: 1 } as const;
const choseThree = { _tag: 'Chose', chosen: [A, B, C], now: 1 } as const;
const began = {
  _tag: 'StepBegan',
  id: A.id,
  name: 'Sign in',
  now: 2,
} as const;
const passed = { _tag: 'Ended', id: A.id, problem: null, now: 3 } as const;
const failed = {
  _tag: 'Ended',
  id: A.id,
  problem: 'no button',
  now: 3,
} as const;
const stop = { _tag: 'StopAsked', now: 3 } as const;

const results = (s: Steps<typeof Scenarios>) =>
  s.model.ended.map(({ scenario, status }) => `${scenario} ${status}`);

it('plays the next waiting Scenario as soon as one ends', () =>
  story((s) => {
    s.send(choseTwo);
    expect(s.state).toMatchObject({
      _tag: 'Playing',
      runs: [{ scenario: 'a', status: 'Playing', startedAt: 1 }],
    });
    s.send(began);
    s.send({
      _tag: 'StepEnded',
      id: A.id,
      problem: null,
      pictures: [{ file: '1-1.png', browser: 'Laptop', kind: 'Chrome' }],
      now: 3,
    });
    s.send(passed);
    expect(results(s)).toEqual(['a Passed']);
    expect(s.state).toMatchObject({
      _tag: 'Playing',
      runs: [{ scenario: 'b', status: 'Playing', startedAt: 3 }],
    });
    s.expectRunning('keep');
  }, 1));

it('plays up to its limit at once, and starts waiting ones as each slot frees', () =>
  story((s) => {
    s.send(choseThree).send(began).send(failed);
    expect(results(s)).toEqual(['a Failed']);
    expect(s.state).toMatchObject({
      _tag: 'Playing',
      runs: [
        { scenario: 'b', status: 'Playing', steps: [] },
        { scenario: 'c', status: 'Playing', startedAt: 3 },
      ],
    });
    expect(s.model.waiting).toEqual([]);
    s.send({ ...passed, id: B.id }).send({ ...passed, id: C.id });
    expect(results(s)).toEqual(['a Failed', 'b Passed', 'c Passed']);
    expect(s.state._tag).toBe('Idle');
    s.expectRunning('keep').expectRunning('keep').expectRunning('keep');
  }, 2));

it('stops what plays and what waits', () =>
  story((s) => {
    s.send(choseThree).send(began).send(stop);
    expect(s.state._tag).toBe('Idle');
    expect(results(s)).toEqual(['a Stopped', 'b Stopped', 'c Stopped']);
    s.expectRunning('keep');
  }, 2));

const invariant = ({ model, state }: StoryRecord<typeof Scenarios>) =>
  (state._tag !== 'Idle' || model.waiting.length === 0) &&
  (state._tag !== 'Playing' ||
    (state.runs.length > 0 &&
      state.runs.length <= model.limit &&
      state.active.length === state.runs.length &&
      state.runs.every(({ status }) => status === 'Playing')));

it('never exceeds its limit and never waits while idle, in every order of four events: never closed, as each run adds a step or a result', () => {
  expect(
    Story.explore(
      Scenarios,
      { input: { limit: 2 } },
      {
        invariant,
        commands: { keep: [{ _tag: 'Kept', ids: [A.id] }] },
        messages: [choseOne, choseThree, began, passed, failed, stop],
        depth: 4,
      },
    ).closed,
  ).toBe(false);
});

it('plays one at a time when asked to', () =>
  story((s) => {
    const alone = (one: Chosen): Chosen => ({ ...one, oneByOne: true });
    s.send({ _tag: 'Chose', chosen: [alone(A), alone(B)], now: 1 });
    expect(s.state).toMatchObject({ active: [{ id: A.id }] });
    s.send(passed);
    expect(s.state).toMatchObject({ active: [{ id: B.id }] });
    s.expectRunning('keep');
  }));
