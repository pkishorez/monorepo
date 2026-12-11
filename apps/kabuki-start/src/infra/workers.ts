import { Stage } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Output from 'alchemy/Output';
import { Effect } from 'effect';
import { D1 } from '@kestack/std-toolkit/alchemy';
import { backend } from '@kestack/web-platform/app/alchemy';
import { pocketTable } from '../apis/pocket/ledger/storage/index.ts';
import { where } from './stage.ts';

const api = <const Id extends string>(id: Id, name: string, port: number) =>
  Cloudflare.Worker(
    id,
    Effect.gen(function* () {
      const at = yield* where;
      const domain = at.domain(name);
      return {
        main: `./src/apis/${name}/worker.server.ts`,
        ...backend(at),
        compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
        ...(domain === undefined ? {} : { domain }),
        ...(at.dev ? { dev: { port, strictPort: true } } : {}),
        env: { AUTH_URL: at.auth, SITE_ORIGIN: at.url() ?? '' },
      };
    }),
  );

export const HelloHttpWorker = api('HelloHttp', 'hello-http', 4581);
export const HelloRpcWorker = api('HelloRpc', 'hello-rpc', 4582);

export const PocketDatabase = Cloudflare.D1.Database(
  'PocketDatabaseV2',
  Effect.gen(function* () {
    const stage = yield* Stage;
    return { name: `kabuki-start-pocket-v2-${stage}` };
  }),
);

export const PocketWorker = Cloudflare.Worker(
  'Pocket',
  Effect.gen(function* () {
    const at = yield* where;
    const domain = at.domain('pocket');
    const database = yield* PocketDatabase;
    const table = yield* D1.table('PocketTableV2', {
      table: pocketTable,
      database,
      mode: 'persistent',
    });
    const deployedAfterTable = Output.map(table.snapshot, () => 'pocket');
    return {
      main: './src/apis/pocket/worker.server.ts',
      ...backend(at),
      compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
      ...(domain === undefined ? {} : { domain }),
      ...(at.dev ? { dev: { port: 4583, strictPort: true } } : {}),
      env: {
        AUTH_URL: at.auth,
        SITE_ORIGIN: at.url() ?? '',
        DB: PocketDatabase,
      },
      tag: deployedAfterTable,
    };
  }),
);
