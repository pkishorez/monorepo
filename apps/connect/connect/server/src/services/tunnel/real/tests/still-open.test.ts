import { Effect, Fiber, Layer } from 'effect';
import { HttpClient, HttpClientResponse } from 'effect/http';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { waitUntilDead } from '../still-open.ts';

const ADDRESS = 'https://ada.trycloudflare.com';

type Answer = 'answers' | 'has no tunnel' | 'is silent';

interface Check {
  readonly tunnel: Answer;
  readonly cloudflare: Answer;
}

const answering: Check = { tunnel: 'answers', cloudflare: 'answers' };

const httpLayer = (checks: ReadonlyArray<Check>) => {
  const left = [...checks];
  let now: Check = answering;
  return Layer.succeed(HttpClient.HttpClient)(
    HttpClient.make((request, url) =>
      Effect.suspend(() => {
        const isTunnel = url.href.startsWith(ADDRESS);
        if (isTunnel) now = left.shift() ?? answering;
        const answer = isTunnel ? now.tunnel : now.cloudflare;
        return answer === 'is silent'
          ? Effect.never
          : Effect.succeed(
              HttpClientResponse.fromWeb(
                request,
                new Response(null, {
                  status: answer === 'answers' ? 404 : 530,
                }),
              ),
            );
      }),
    ),
  );
};

const isDeadAfter = (checks: ReadonlyArray<Check>) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const dead = yield* waitUntilDead(ADDRESS).pipe(
        Effect.provide(httpLayer(checks)),
        Effect.forkChild({ startImmediately: true }),
      );
      for (const _ of [...checks, answering])
        yield* TestClock.adjust('80 seconds');
      const ended = dead.pollUnsafe();
      yield* Fiber.interrupt(dead);
      return ended !== undefined;
    }).pipe(Effect.provide(TestClock.layer())),
  );

const gone: Check = { tunnel: 'has no tunnel', cloudflare: 'answers' };
const offline: Check = { tunnel: 'is silent', cloudflare: 'is silent' };

describe('a tunnel that is still open', () => {
  it('is dead once its address misses three checks while Cloudflare answers', async () => {
    expect(await isDeadAfter([answering, gone, gone])).toBe(false);
    expect(await isDeadAfter([answering, gone, gone, gone])).toBe(true);
  });

  it('is dead when its address says nothing at all', async () => {
    const silent: Check = { tunnel: 'is silent', cloudflare: 'answers' };
    expect(await isDeadAfter([answering, silent, silent, silent])).toBe(true);
  });

  it('is kept while this Computer has no internet', async () => {
    expect(await isDeadAfter([answering, ...Array(10).fill(offline)])).toBe(
      false,
    );
  });

  it('is kept after a hiccup', async () => {
    expect(
      await isDeadAfter([answering, gone, gone, answering, gone, gone]),
    ).toBe(false);
  });

  it('is dead when Cloudflare never knew its address', async () => {
    expect(await isDeadAfter([gone, gone, gone])).toBe(true);
  });

  it('is kept when this Computer could never see its own address', async () => {
    const blocked: Check = { tunnel: 'is silent', cloudflare: 'answers' };
    expect(await isDeadAfter(Array(10).fill(blocked))).toBe(false);
  });
});
