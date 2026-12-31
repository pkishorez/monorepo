import { Clock, Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeClock } from '../clock.ts';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const sleeping = (clock: Clock.Clock, told: Array<string>, seconds: number) =>
  Effect.runFork(
    Effect.sleep(`${seconds} seconds`).pipe(
      Effect.andThen(Effect.sync(() => told.push(`${seconds} s`))),
      Effect.provideService(Clock.Clock, clock),
    ),
  );

describe('the clock of a Fake World', () => {
  it('stands still until it is moved, and wakes one after another', async () => {
    const clock = makeClock();
    const told: Array<string> = [];
    clock.setSpeed(0);
    const start = clock.now();
    sleeping(clock, told, 5);
    sleeping(clock, told, 2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(told).toEqual([]);
    clock.forward(10_000);
    await vi.advanceTimersByTimeAsync(0);
    expect(told).toEqual(['2 s']);
    expect(clock.now() - start).toBe(2_000);
    clock.forward(10_000);
    await vi.advanceTimersByTimeAsync(0);
    expect(told).toEqual(['2 s', '5 s']);
  });

  it('follows real time at its speed, and pauses', async () => {
    const clock = makeClock();
    const told: Array<string> = [];
    clock.setSpeed(2);
    sleeping(clock, told, 10);
    await vi.advanceTimersByTimeAsync(4_000);
    clock.setSpeed(0);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(told).toEqual([]);
    clock.setSpeed(1);
    await vi.advanceTimersByTimeAsync(1_900);
    expect(told).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(told).toEqual(['10 s']);
  });

  it('forgets a sleep that was given up', async () => {
    const clock = makeClock();
    const told: Array<string> = [];
    clock.setSpeed(0);
    const fiber = sleeping(clock, told, 2);
    await vi.advanceTimersByTimeAsync(0);
    fiber.interruptUnsafe();
    await vi.advanceTimersByTimeAsync(0);
    clock.forward(5_000);
    await vi.advanceTimersByTimeAsync(0);
    expect(told).toEqual([]);
  });
});
