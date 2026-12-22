import { EventEmitter } from 'node:events';
import { Effect, Stream } from 'effect';
import type { BrowserContext } from 'playwright-core';
import { expect, it } from 'vitest';
import { linesOf } from '../real/lines.js';

it('says where a page went, without the DevTools token in its address', async () => {
  const context = new EventEmitter();
  const said = await Effect.runPromise(
    Effect.gen(function* () {
      const lines = yield* linesOf(context as unknown as BrowserContext);
      context.emit('framenavigated', {
        parentFrame: () => null,
        url: () => 'https://web/?kabuki-session=one&devtools=secret#top',
      });
      return yield* Stream.runCollect(Stream.take(lines, 1));
    }),
  );
  expect([...said]).toEqual(['[page] https://web/?kabuki-session=one#top']);
});
