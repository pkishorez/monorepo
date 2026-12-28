import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps, StoryRecord } from '@kestack/kabuki/fake/types';
import { Scenarios } from '../index.js';
import type { Batch, Chosen } from '../index.js';

const chosen = (scenario: string): Chosen => ({
  id: `shop/main/${scenario}`,
  project: 'shop',
  worktree: 'main',
  scenario,
  name: scenario,
  path: '/shop',
  file: `scenarios/${scenario}.ts`,
  folder: `/shop/.workbench/scenarios/${scenario}`,
});

const [A, B, C] = [chosen('a'), chosen('b'), chosen('c')];

const alone = (one: Chosen): Batch => ({
  since: 1,
  tree: 'a-tree',
  rebuild: false,
  chosen: [one],
});

const story = (play: (s: Steps<typeof Scenarios>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Scenarios), play)));

const chose = {
  _tag: 'Chose',
  batches: [alone(A), alone(B)],
  now: 1,
} as const;
const choseTogether = {
  _tag: 'Chose',
  batches: [{ ...alone(A), chosen: [A, B] }, alone(C)],
  now: 1,
} as const;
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

it('plays the next Batch once one ends', () =>
  story((s) => {
    s.send(chose);
    expect(s.state).toMatchObject({ _tag: 'Playing', batch: alone(A) });
    s.send(began);
    s.send({
      _tag: 'StepEnded',
      id: A.id,
      problem: null,
      pictures: [{ file: '1-1.png', browser: 'Laptop' }],
      now: 3,
    });
    s.send(passed);
    expect(results(s)).toEqual(['a Passed']);
    expect(s.state).toMatchObject({
      _tag: 'Playing',
      batch: alone(B),
      runs: [{ scenario: 'b', status: 'Playing', startedAt: 3 }],
    });
    s.expectRunning('keep');
  }));

it('plays those of one Batch at the same time, and goes on once all of them ended', () =>
  story((s) => {
    s.send(choseTogether).send(began).send(failed);
    expect(s.state).toMatchObject({
      _tag: 'Playing',
      runs: [
        {
          scenario: 'a',
          status: 'Failed',
          steps: [{ name: 'Sign in', status: 'Failed' }],
        },
        { scenario: 'b', status: 'Playing', steps: [] },
      ],
    });
    s.send({ ...passed, id: B.id });
    expect(results(s)).toEqual(['a Failed', 'b Passed']);
    expect(s.state).toMatchObject({ _tag: 'Playing', batch: alone(C) });
    s.expectRunning('keep').expectRunning('keep');
  }));

it('stops what plays and what waits', () =>
  story((s) => {
    s.send(choseTogether).send(began).send(passed).send(stop);
    expect(s.state._tag).toBe('Idle');
    expect(results(s)).toEqual(['a Passed', 'b Stopped', 'c Stopped']);
    s.expectRunning('keep').expectRunning('keep');
  }));

const invariant = ({ model, state }: StoryRecord<typeof Scenarios>) =>
  (state._tag !== 'Idle' || model.waiting.length === 0) &&
  (state._tag !== 'Playing' ||
    state.runs.some(({ status }) => status === 'Playing'));

it('always has one that plays, and never waits while nothing does, in every order of four events: never closed, as each run adds a step or a result', () => {
  expect(
    Story.explore(Scenarios, undefined, {
      invariant,
      commands: { keep: [] },
      messages: [chose, choseTogether, began, passed, failed, stop],
      depth: 4,
    }).closed,
  ).toBe(false);
});
