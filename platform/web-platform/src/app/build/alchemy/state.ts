import { Stage, localState } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect, Layer } from 'effect';
import { isDeployedStage } from './stage.ts';

const state = Layer.unwrap(
  Effect.gen(function* () {
    const stage = yield* Stage;
    return isDeployedStage(stage) ? Cloudflare.state() : localState();
  }),
);

/**
 * Where alchemy keeps what it has deployed, by Stage.
 *
 * A deployed Stage in Cloudflare's state store, so CI and anyone deploying
 * it share one record; anyone's own on disk in `.alchemy/state`. Opt-in: a
 * Stack may keep its state anywhere else.
 */
export const State: Layer.Layer<
  Layer.Success<typeof state>,
  never,
  any
> = state;
