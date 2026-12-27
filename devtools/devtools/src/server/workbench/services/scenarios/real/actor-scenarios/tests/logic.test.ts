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
  prepare: null,
  commit: 'abc',
  copy: '/copies/shop',
  folder: `/shop/.workbench/scenarios/${scenario}`,
});

const [A, B] = [chosen('a'), chosen('b')];

const story = (play: (s: Steps<typeof Scenarios>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Scenarios), play)));

const chose = { _tag: 'Chose', chosen: [A, B], now: 1 } as const;
const prepared = { _tag: 'Prepared', copy: 'scenarios-main' } as const;
const began = { _tag: 'StepBegan', name: 'Sign in', now: 2 } as const;
const passed = { _tag: 'Ended', problem: null, now: 3 } as const;
const failed = { _tag: 'Ended', problem: 'no button', now: 3 } as const;
const stop = { _tag: 'StopAsked', now: 3 } as const;

const results = (s: Steps<typeof Scenarios>) =>
  s.model.ended.map(({ scenario, status }) => `${scenario} ${status}`);

it('plays the next once one passes', () =>
  story((s) => {
    s.send(chose);
    expect(s.state).toMatchObject({ _tag: 'Preparing', chosen: A });
    s.send(prepared).send(began);
    s.send({ _tag: 'StepEnded', problem: null, pictures: ['1-1.png'], now: 3 });
    s.send(passed);
    expect(results(s)).toEqual(['a Passed']);
    expect(s.state).toMatchObject({ _tag: 'Preparing', chosen: B });
    s.expectRunning('keep');
  }));

it('plays no more once one fails, and marks the step it was in', () =>
  story((s) => {
    s.send(chose).send(prepared).send(began).send(failed);
    expect(results(s)).toEqual(['a Failed', 'b Stopped']);
    expect(s.model.ended[0]?.steps).toMatchObject([{ status: 'Failed' }]);
    expect(s.state._tag).toBe('Idle');
    s.expectRunning('keep');
  }));

it('plays no more once its copy could not be made', () =>
  story((s) => {
    s.send(chose).send(failed);
    expect(results(s)).toEqual(['a Failed', 'b Stopped']);
    s.expectRunning('keep');
  }));

it('stops what plays and what waits, getting ready or playing', () =>
  Promise.all([
    story((s) => {
      s.send(chose).send(stop);
      expect(results(s)).toEqual(['a Stopped', 'b Stopped']);
      s.expectRunning('keep');
    }),
    story((s) => {
      s.send(chose).send(prepared).send(began).send(stop);
      expect(results(s)).toEqual(['a Stopped', 'b Stopped']);
      expect(s.model.ended[0]?.steps).toMatchObject([{ status: 'Stopped' }]);
      s.expectRunning('keep');
    }),
  ]));

const invariant = ({ model, state }: StoryRecord<typeof Scenarios>) =>
  state._tag !== 'Idle' || model.waiting.length === 0;

it('never waits while nothing plays, in every order of four events: never closed, as each run adds a step or a result', () => {
  expect(
    Story.explore(Scenarios, undefined, {
      invariant,
      commands: { keep: [] },
      messages: [chose, prepared, began, passed, failed, stop],
      depth: 4,
    }).closed,
  ).toBe(false);
});
