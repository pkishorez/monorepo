import { expect, it } from 'vitest';
import type {
  WorkbenchScenarioRun,
  WorkbenchScenarioStep,
} from '../../../../replica/index.js';
import { runTitle, testsSummary, took } from '../shared/index.js';
import type { Test } from '../shared/index.js';

const step = (
  name: string,
  status: WorkbenchScenarioStep['status'],
): WorkbenchScenarioStep => ({
  name,
  status,
  problem: null,
  startedAt: 0,
  endedAt: null,
  pictures: [],
});

const test = (
  name: string,
  given: Partial<WorkbenchScenarioRun> | null,
): Test => ({
  id: name,
  name,
  group: 'shop',
  run:
    given === null
      ? null
      : {
          id: name,
          project: 'shop',
          worktree: 'main',
          scenario: name,
          name,
          status: 'Waiting',
          problem: null,
          startedAt: 0,
          endedAt: 32_000,
          steps: [],
          copy: null,
          ...given,
        },
});

const PASSED = test('one', { status: 'Passed' });
const FAILED = test('two', {
  status: 'Failed',
  steps: [step('Sign in', 'Passed'), step('Add Todos', 'Failed')],
});
const NEVER = test('three', null);

it('says what each run did, or is doing', () => {
  expect(runTitle(PASSED)).toBe('Passed · 32 s');
  expect(runTitle(FAILED)).toBe('Failed at “Add Todos”');
  expect(runTitle(NEVER)).toBe('Never played');
  expect(
    runTitle(
      test('four', { status: 'Playing', steps: [step('Sign in', 'Playing')] }),
    ),
  ).toBe('Sign in…');
  expect(took({ startedAt: 0, endedAt: 95_000 })).toBe('1 min 35 s');
});

it.each([
  [[PASSED, PASSED], 'ready', '2 passed'],
  [[PASSED, NEVER], 'idle', '1 passed, 1 not played'],
  [[PASSED, FAILED, NEVER], 'failed', '1 failed, 1 passed, 1 not played'],
  [[NEVER, NEVER], 'idle', 'Not played'],
  [[test('four', {}), FAILED], 'busy', 'Waiting…'],
  [
    [test('four', {}), test('five', { status: 'Preparing' }), FAILED],
    'busy',
    'Playing five…',
  ],
  [
    [test('four', { status: 'Playing' }), test('five', { status: 'Playing' })],
    'busy',
    'Playing 2 together…',
  ],
] as const)('sums up all of them %#', (tests, tone, text) => {
  expect(testsSummary(tests)).toEqual({ tone, text });
});
