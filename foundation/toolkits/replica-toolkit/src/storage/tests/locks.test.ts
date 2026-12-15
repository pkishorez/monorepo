import { Effect, Fiber } from 'effect';
import { describe, expect } from 'vitest';
import { exclusive } from '../tables/locks.js';
import { webLocks } from '../tabs/index.js';
import { asyncLockManager } from './fake-locks.js';
import { eventually, live } from './suite.js';

describe('webLocks', () => {
  live('lets go of an ifAvailable lock granted after an interrupt', () =>
    Effect.gen(function* () {
      const manager = asyncLockManager(5);
      const locks = webLocks(manager);
      const taking = yield* Effect.forkChild(
        locks.take('x', 'exclusive', false),
      );
      yield* Effect.sleep('1 millis');
      yield* Fiber.interrupt(taking);
      yield* eventually(() => expect(manager.held()).toBe(0));
      const again = yield* locks.take('x', 'exclusive', false);
      expect(again).not.toBeNull();
      again?.();
      yield* eventually(() => expect(manager.held()).toBe(0));
    }),
  );

  live('lets go of a waited lock granted after an interrupt', () =>
    Effect.gen(function* () {
      const manager = asyncLockManager(5);
      const locks = webLocks(manager);
      const taking = yield* Effect.forkChild(locks.take('x', 'shared', true));
      yield* Effect.sleep('1 millis');
      yield* Fiber.interrupt(taking);
      yield* eventually(() => expect(manager.held()).toBe(0));
    }),
  );

  live('an interrupted lock leaves the name free for the next holder', () =>
    Effect.gen(function* () {
      const manager = asyncLockManager(5);
      const lock = exclusive(webLocks(manager), 'scope');
      const leaving = yield* Effect.forkChild(lock('sync', Effect.never));
      yield* Effect.sleep('1 millis');
      yield* Fiber.interrupt(leaving);
      const next = yield* lock('sync', Effect.succeed('led')).pipe(
        Effect.timeout('1 second'),
      );
      expect(next).toBe('led');
    }),
  );
});
