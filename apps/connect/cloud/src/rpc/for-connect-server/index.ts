import { Effect } from 'effect';
import {
  CloudForConnectServer,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/cloud/for-connect-server';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../../about.ts';

export const forConnectServer = {
  path: PATH,
  answer: server(
    CloudForConnectServer,
    CloudForConnectServer.toLayer({
      About: () => Effect.succeed({ ...about, version: VERSION }),
    }),
  ),
};
