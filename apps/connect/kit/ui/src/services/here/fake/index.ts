import { Effect, Layer, Stream } from 'effect';
import { Here, type HereService } from '../contract/index.js';

export const fakeHere = (given: Partial<HereService> = {}): Layer.Layer<Here> =>
  Layer.succeed(Here, {
    device: 'phone',
    aboutAsked: Effect.succeed(false),
    chatAsked: Effect.succeed(null),
    loaded: Stream.concat(
      Stream.make({ version: '1.0.0', update: 'current' as const }),
      Stream.never,
    ),
    usage: Effect.succeed({ accounts: [], deviceBytes: 0 }),
    clear: Effect.void,
    ...given,
  });
