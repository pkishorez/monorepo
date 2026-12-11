import { Effect } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Phone } from '../../contract/index.ts';
import { phoneLayerReal } from '../index.ts';

const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) Chrome/150.0';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/150.0';

const at = { plugin: 'todos', account: 'me' };

const inBrowser = <A>(
  navigator: { readonly userAgent: string; readonly vibrate?: unknown },
  use: (phone: Phone['Service']) => Effect.Effect<A>,
) => {
  vi.stubGlobal('navigator', navigator);
  return Effect.flatMap(Phone, use).pipe(
    Effect.provide(phoneLayerReal),
    Effect.runPromise,
  );
};

afterEach(() => vi.unstubAllGlobals());

describe('the phone in a browser', () => {
  it('buzzes on Android, for the Hub and for an app’s frame', async () => {
    const vibrate = vi.fn(() => true);
    const hello = await inBrowser({ userAgent: ANDROID, vibrate }, (phone) =>
      Effect.gen(function* () {
        yield* phone.feel('tick');
        yield* phone.answer(at, { _tag: 'Feel', touch: 'failure' });
        return yield* phone.answer(at, { _tag: 'Hello' });
      }),
    );
    expect(vibrate.mock.calls).toEqual([[40], [140]]);
    expect(hello).toEqual({
      _tag: 'Phone',
      offers: { feel: true, notify: false, download: false, links: false },
    });
  });

  it('feels nothing where the browser has no vibration, or only says it does', async () => {
    const vibrate = vi.fn(() => true);
    for (const navigator of [
      { userAgent: ANDROID },
      { userAgent: MAC, vibrate },
    ]) {
      const offers = await inBrowser(navigator, (phone) =>
        Effect.andThen(phone.feel('tap'), phone.offers),
      );
      expect(offers.feel).toBe(false);
    }
    expect(vibrate).not.toHaveBeenCalled();
  });
});
