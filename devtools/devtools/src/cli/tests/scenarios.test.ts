import { Effect, Exit } from 'effect';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ScenarioRun } from '../../server/workbench/rpc/workbench/contract/index.js';
import { follow } from '../scenarios.js';

const passed: ScenarioRun = {
  id: 'shop/main/a',
  project: 'shop',
  worktree: 'main',
  scenario: 'a',
  name: 'Buy a book',
  status: 'Passed',
  problem: null,
  startedAt: 0,
  endedAt: 1000,
  steps: [],
};

const lost = new Error('socket hang up');

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const followed = async (answers: () => Effect.Effect<[ScenarioRun], Error>) => {
  const exit = Effect.runPromiseExit(
    follow(Effect.suspend(answers), [passed.id]),
  );
  await vi.advanceTimersByTimeAsync(60_000);
  return exit;
};

it('goes on following a play when DevTools misses an answer', async () => {
  let asked = 0;
  const exit = await followed(() => {
    asked += 1;
    return asked === 1 ? Effect.fail(lost) : Effect.succeed([passed]);
  });
  expect(exit).toEqual(Exit.succeed(true));
});

it('gives up once DevTools stays away', async () => {
  expect(Exit.isFailure(await followed(() => Effect.fail(lost)))).toBe(true);
});
