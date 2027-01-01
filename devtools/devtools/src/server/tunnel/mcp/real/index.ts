import { Effect, Layer } from 'effect';
import { McpServer } from 'effect/ai';
import { FLOWS_PATH } from '../../../workbench/http/flows/contract/index.js';
import { Tunnel } from '../../contract/index.js';
import { linkThrough } from '../../shared/index.js';
import { TunnelRefused, TunnelTools } from '../contract/index.js';

const handlers = TunnelTools.toLayer(
  Effect.gen(function* () {
    const tunnel = yield* Tunnel;
    return {
      devtools_tunnel: ({ on }) =>
        on
          ? tunnel.open.pipe(
              Effect.map((open) =>
                [
                  `DevTools: ${linkThrough(open, '/')}`,
                  `Flows: ${linkThrough(open, `${FLOWS_PATH}/`)}`,
                ].join('\n'),
              ),
              Effect.catchTag(
                'TunnelFailed',
                ({ message }) => new TunnelRefused({ message }),
              ),
            )
          : Effect.as(tunnel.close, 'The tunnel is closed.'),
    };
  }),
);

export const tunnelTools = McpServer.toolkit(TunnelTools, {
  content: {
    devtools_tunnel: (one: string) => [{ type: 'text' as const, text: one }],
  },
}).pipe(Layer.provide(handlers));
