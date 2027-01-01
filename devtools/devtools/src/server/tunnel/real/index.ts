import { Effect, Layer } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { Tunnel, TunnelFailed } from '../contract/index.js';
import { Tunnel as TunnelActor } from './actor-tunnel/index.js';

export const tunnelLayer = ({ devtools }: { readonly devtools: string }) =>
  Layer.effect(Tunnel)(
    Effect.map(
      Runtime.scoped(TunnelActor, { input: { devtools } }),
      ({ root }) =>
        Tunnel.of({
          now: Effect.sync(() =>
            root.state._tag === 'Open' ? root.state.tunnel : null,
          ),
          open: Effect.flatMap(
            Effect.orDie(root.operations.open({})),
            (answer) =>
              answer._tag === 'Open'
                ? Effect.succeed(answer.tunnel)
                : Effect.fail(new TunnelFailed({ message: answer.problem })),
          ),
          close: Effect.orDie(root.operations.close({})),
        }),
    ),
  );
