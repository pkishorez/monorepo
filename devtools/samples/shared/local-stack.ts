import * as Cloudflare from '@alchemy.run/cloudflare';
import { AlchemyContext, localState } from 'alchemy';
import { RandomProvider } from 'alchemy/Random';
import { Config, Effect, Layer } from 'effect';

export const localStack = {
  providers: Layer.merge(Cloudflare.providers(), RandomProvider()),
  state: localState(),
};

export const onlyHere = Effect.gen(function* () {
  const { dev } = yield* AlchemyContext;
  if (!dev)
    yield* Effect.die(new Error('The samples run only on this machine'));
  yield* Config.Number('PORT');
});
