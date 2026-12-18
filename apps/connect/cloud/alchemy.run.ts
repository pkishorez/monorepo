import { localState, Stack, Stage } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect } from 'effect';
import { backend } from '@kestack/web-platform/app/alchemy';

export const CloudWorker = Cloudflare.Worker(
  'Worker',
  Effect.gen(function* () {
    if ((yield* Stage) !== 'local')
      return yield* Effect.die(
        new Error('Connect runs only on this machine for now'),
      );
    return {
      main: './src/worker.ts',
      ...backend({ dev: true }),
      workersDev: false,
      dev: { port: Number(process.env['PORT']) },
      compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
    };
  }),
);

export default Stack(
  'ConnectCloud',
  { providers: Cloudflare.providers(), state: localState() },
  CloudWorker,
);
