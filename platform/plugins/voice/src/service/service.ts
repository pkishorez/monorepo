import { nativePlugin, platform } from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Option, type Scope } from 'effect';
import {
  PLUGIN_NAME,
  type Capture,
  type VoicePlugin,
} from '../contract/index.ts';
import { nativeCapture, nativeEngine } from './native.ts';
import { voiceOverCapture } from './over-capture.ts';
import { unavailableVoice } from './unavailable.ts';
import type { VoiceService } from './voice.ts';

const inPhoneApp = () => {
  const { _tag } = platform();
  return _tag === 'IosApp' || _tag === 'AndroidApp';
};

const hasMicrophone = () =>
  typeof navigator.mediaDevices?.getUserMedia === 'function' &&
  typeof AudioWorkletNode === 'function';

const tinyOver = (capture: Capture) =>
  Effect.promise(async () => {
    const { tinyEngine } = await import('./tiny-asr/index.ts');
    return tinyEngine(async ({ id, from, to }) =>
      from < to
        ? capture.read({ id, start: from, length: to - from })
        : new Int16Array(),
    );
  });

const here: Effect.Effect<VoiceService, never, Scope.Scope> = Effect.suspend(
  () =>
    Option.match(nativePlugin<VoicePlugin>(PLUGIN_NAME), {
      onSome: (plugin) => {
        const capture = nativeCapture(plugin);
        return Effect.flatMap(tinyOver(capture), (tiny) =>
          voiceOverCapture(capture, [nativeEngine(plugin), tiny]),
        );
      },
      onNone: () => {
        if (inPhoneApp())
          return Effect.succeed(unavailableVoice('AppLacksPlugin'));
        if (!hasMicrophone())
          return Effect.succeed(unavailableVoice('NoMicrophone'));
        return Effect.gen(function* () {
          const { BrowserCapture } = yield* Effect.promise(
            () => import('./browser/index.ts'),
          );
          const capture = new BrowserCapture();
          return yield* voiceOverCapture(capture, [yield* tinyOver(capture)]);
        });
      },
    }),
);

export class Voice extends Context.Service<Voice, VoiceService>()(
  '@kestack/plugin-voice/Voice',
) {
  static readonly layer: Layer.Layer<Voice> = Layer.effect(Voice, here);
}
