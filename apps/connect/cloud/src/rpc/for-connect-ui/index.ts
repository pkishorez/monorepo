import { Effect } from 'effect';
import {
  CloudForConnectUi,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/cloud/for-connect-ui';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../../about.ts';

export const forConnectUi = {
  path: PATH,
  answer: server(
    CloudForConnectUi,
    CloudForConnectUi.toLayer({
      About: () => Effect.succeed({ ...about, version: VERSION }),
    }),
  ),
};
