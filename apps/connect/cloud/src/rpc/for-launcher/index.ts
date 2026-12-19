import { Effect } from 'effect';
import {
  CloudForLauncher,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/cloud/for-launcher';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../../about.ts';

export const forLauncher = {
  path: PATH,
  answer: server(
    CloudForLauncher,
    CloudForLauncher.toLayer({
      About: () => Effect.succeed({ ...about, version: VERSION }),
    }),
  ),
};
