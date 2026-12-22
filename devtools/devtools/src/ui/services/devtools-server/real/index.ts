import { Effect, Layer, Stream } from 'effect';
import {
  dialSessions,
  remoteKabukiSessionLayer,
} from '@kestack/devtools-kabuki/devtools';
import { DevtoolsServer, ServerUnreachable } from '../contract/index.js';

const unreachable = () =>
  new ServerUnreachable({
    message: 'DevTools isn’t running. Start it again with: devtools',
  });

export const devtoolsServerLayer = (origin: string) =>
  Layer.effect(DevtoolsServer)(
    Effect.map(dialSessions(origin), (client) =>
      DevtoolsServer.of({
        sessions: client.watch().pipe(Stream.mapError(unreachable)),
        session: (name) => remoteKabukiSessionLayer(origin, name),
      }),
    ),
  );
