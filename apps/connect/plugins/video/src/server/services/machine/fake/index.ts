import { type Duration, Effect, Layer, Ref } from 'effect';
import { Machine, type Tool } from '../contract/index.ts';

export const FAKE_CONFIG = '~/.config/yt-dlp/config';

export const fakeMachine = (
  beat: Duration.Input,
  missing: ReadonlyArray<Tool>,
  cookies: boolean,
) =>
  Layer.effect(
    Machine,
    Effect.gen(function* () {
      const configured = yield* Ref.make(cookies);
      return Machine.of({
        has: (tool) => Effect.as(Effect.sleep(beat), !missing.includes(tool)),
        browsers: Effect.succeed(['chrome', 'firefox', 'safari']),
        cookies: Effect.map(Ref.get(configured), (yes) => ({
          configured: yes,
          file: yes ? FAKE_CONFIG : null,
        })),
        useBrowserCookies: () =>
          Effect.as(Ref.set(configured, true), FAKE_CONFIG),
      });
    }),
  );
