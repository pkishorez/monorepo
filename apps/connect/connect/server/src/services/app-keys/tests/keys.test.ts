import { Effect, Redacted } from 'effect';
import { describe, expect, it } from 'vitest';
import { AppKeys } from '../contract/index.ts';
import { secretAppKeysLayer } from '../real/index.ts';

const withKeys = <A>(secret: string, use: Effect.Effect<A, never, AppKeys>) =>
  Effect.runPromise(
    use.pipe(Effect.provide(secretAppKeysLayer(Redacted.make(secret)))),
  );

const todos = { id: 'todos', start: 3 };

describe('app keys', () => {
  it('gives each start of an App its own pass and key, and the same again when asked', async () => {
    const [pass, again, next, key] = await withKeys(
      'a-secret',
      Effect.gen(function* () {
        const keys = yield* AppKeys;
        return [
          yield* keys.pass(todos),
          yield* keys.pass(todos),
          yield* keys.pass({ ...todos, start: 4 }),
          yield* keys.key(todos),
        ];
      }),
    );
    expect(pass).toBe(again);
    expect(pass).not.toBe(next);
    expect(pass).not.toContain(key);
    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('knows a pass it gave, and which start of which App it is for', async () => {
    const [claimed, isPass, other, notAPass] = await withKeys(
      'a-secret',
      Effect.gen(function* () {
        const keys = yield* AppKeys;
        const pass = yield* keys.pass(todos);
        return [
          keys.claimedStart(pass),
          yield* keys.isPass(todos, pass),
          yield* keys.isPass({ id: 'notes', start: 3 }, pass),
          keys.claimedStart('not a pass'),
        ];
      }),
    );
    expect([claimed, isPass, other, notAPass]).toEqual([
      todos,
      true,
      false,
      null,
    ]);
  });

  it('gives other passes and keys after Connect starts again, with a new secret', async () => {
    const pass = (secret: string) =>
      withKeys(
        secret,
        Effect.flatMap(AppKeys, (keys) => keys.pass(todos)),
      );
    expect(await pass('one-secret')).not.toBe(await pass('another-secret'));
  });
});
