import { Effect, Fiber, Queue, Stream } from 'effect';
import { afterEach, expect, it } from 'vitest';
import { type ThemeShown, themeHere } from '../real/theme.ts';

const root = document.documentElement;

const show = (name: string, scheme: 'light' | 'dark') => {
  root.setAttribute('data-ui-theme', name);
  root.style.colorScheme = scheme;
};

afterEach(() => {
  root.removeAttribute('data-ui-theme');
  root.removeAttribute('style');
});

it('tells a frame the theme the Hub shows, by its light or dark and by name, and every change after', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        show('paper', 'light');
        const told = yield* Queue.unbounded<ThemeShown>();
        yield* Effect.forkScoped(
          Stream.runForEach(themeHere, (shown) => Queue.offer(told, shown)),
        );
        expect(yield* Queue.take(told)).toEqual({
          theme: 'light',
          themeName: 'paper',
        });
        show('midnight', 'dark');
        expect(yield* Queue.take(told)).toEqual({
          theme: 'dark',
          themeName: 'midnight',
        });
        root.setAttribute('data-other', '');
        show('midnight', 'dark');
        const fiber = yield* Effect.forkScoped(Queue.take(told));
        yield* Effect.sleep('20 millis');
        expect(fiber.pollUnsafe()).toBeUndefined();
        yield* Fiber.interrupt(fiber);
      }),
    ),
  ));
