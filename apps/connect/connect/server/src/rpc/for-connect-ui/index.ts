import { Effect } from 'effect';
import {
  ConnectServerForConnectUi,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { route } from '@kestack/rpc-toolkit/rpc/websocket';
import { about } from '../../about.ts';

export const handlersForConnectUi = ({
  name,
  key,
}: {
  readonly name: string;
  readonly key: string;
}) =>
  route(
    ConnectServerForConnectUi,
    ConnectServerForConnectUi.toLayer({
      About: () => Effect.succeed({ ...about, version: VERSION }),
      Hello: () => Effect.succeed(`Hello from ${name}`),
    }),
    { path: PATH, key },
  );
