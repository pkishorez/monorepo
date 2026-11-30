import { Stage } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Output from 'alchemy/Output';
import { Effect } from 'effect';
import { Site } from '@kestack/web-platform/app/alchemy';
import { D1 } from '@kestack/std-toolkit/alchemy';
import { connectionsTable } from '../src/server/index.ts';
import { catalog, minConnect, ReleaseFiles } from './catalog.ts';
import { CONNECT, where } from './stage.ts';

export const ConnectCloudDatabase = Cloudflare.D1.Database(
  'ConnectCloudDatabase',
  Effect.gen(function* () {
    const stage = yield* Stage;
    return { name: `connect-cloud-${stage}` };
  }),
);

export const ConnectCloud = Site({ ...CONNECT, id: 'ConnectCloud' }, () =>
  Effect.gen(function* () {
    const at = yield* where;
    const database = yield* ConnectCloudDatabase;
    const table = yield* D1.table('ConnectionsTable', {
      table: connectionsTable,
      database,
      mode: 'persistent',
    });
    return {
      main: './src/worker.ts',
      env: {
        VITE_AUTH_URL: at.authUrl,
        AUTH_URL: at.authUrl,
        ALLOWED_ORIGINS: at.origins,
        CATALOG: yield* catalog,
        MIN_CONNECT: yield* minConnect,
        DB: ConnectCloudDatabase,
        RELEASE_FILES: ReleaseFiles,
        COMMIT: process.env['CONNECT_COMMIT'] ?? 'local',
      },
      assets: { runWorkerFirst: ['/rpc/*', '/auth', '/releases/*'] },
      tag: Output.map(table.snapshot, () => 'connections'),
    };
  }),
);
