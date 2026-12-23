import { Effect, Layer } from 'effect';
import type { Stream } from 'effect';
import {
  CloudUiForAppUi,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/cloud-ui/for-app-ui';
import type { AppServer } from '@kestack/connect-contracts/cloud-ui/for-app-ui';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { about } from '../../about.ts';
import { Haptics } from '../../services/haptics/contract/index.ts';

const handlersForAppUi = (servers: Stream.Stream<AppServer>) =>
  CloudUiForAppUi.toLayer({
    About: () => Effect.succeed({ ...about, version: VERSION }),
    AppServer: () => servers,
    PlayHaptic: ({ pattern }) =>
      Effect.flatMap(Haptics, (haptics) => haptics.play(pattern)).pipe(
        Effect.catchTag('HapticsUnavailable', ({ message }) =>
          Effect.fail(new Refused({ why: message })),
        ),
      ),
  });

export const serveAppUi = (
  servers: Stream.Stream<AppServer>,
  port: MessagePort,
) =>
  Layer.build(
    server(CloudUiForAppUi, port).pipe(
      Layer.provide(handlersForAppUi(servers)),
    ),
  );
