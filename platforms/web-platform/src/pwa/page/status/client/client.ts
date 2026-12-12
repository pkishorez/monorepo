import { Context, Effect, Layer } from 'effect';
import type { ClientBuildInfo } from '../../../contract/config/index.js';
import { register } from './registration.js';
import { clearRuntimeCaches } from './runtime-cache.js';
import { makeStatus, type StatusService } from './status.js';

export { PwaStatus } from './status.js';

export class Pwa extends Context.Service<
  Pwa,
  StatusService & {
    readonly clearRuntimeCache: Effect.Effect<void>;
  }
>()('@kestack/web-platform/pwa/Pwa') {
  static layer(info: ClientBuildInfo): Layer.Layer<Pwa> {
    return Layer.effect(
      this,
      Effect.gen(function* () {
        const registration = yield* register(info);
        const status = yield* makeStatus(info.update, registration);
        return { ...status, clearRuntimeCache: clearRuntimeCaches };
      }),
    );
  }
}

export const clearRuntimeCache: Effect.Effect<void> = clearRuntimeCaches;
