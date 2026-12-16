import { makeRandom, RemovalPolicy, Stage } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Output from 'alchemy/Output';
import { Effect } from 'effect';
import { Site } from '@kestack/web-platform/app/alchemy';
import { D1 } from '@kestack/std-toolkit/alchemy';
import { cloudTable } from '@kestack/connect-cloud/server';
import { cliRelease, minCli, newestCli } from './cli-version.ts';
import { authWorkerOf, CONNECT, where } from './stage.ts';

const inProduction = Effect.map(Stage, (stage) => stage === 'prod');

export const ConnectCloudDatabase = Cloudflare.D1.Database(
  'ConnectCloudDatabase',
  Effect.gen(function* () {
    const stage = yield* Stage;
    return { name: `connect-cloud-${stage}` };
  }),
).pipe(RemovalPolicy.protect(inProduction));

const connectCommand = process.env['CONNECT_COMMAND'];

export const ConnectCloud = Site({ ...CONNECT, id: 'ConnectCloud' }, () =>
  Effect.gen(function* () {
    const at = yield* where;
    const deployed = at.domain() !== undefined;
    const database = yield* ConnectCloudDatabase;
    const runtime = cliRelease();
    const table = yield* D1.table('ConnectionsTable', {
      table: cloudTable,
      database,
      mode: 'persistent',
    });
    return {
      main: './src/worker.ts',
      env: {
        VITE_AUTH_URL: at.authUrl,
        ...(at.url() === undefined ? {} : { VITE_CONNECT_URL: at.url()! }),
        ...(connectCommand === undefined
          ? {}
          : { VITE_CONNECT_COMMAND: connectCommand }),
        AUTH_URL: at.authUrl,
        ...(deployed ? { AUTH: yield* authWorkerOf(at.stage) } : {}),
        MIN_CLI: yield* minCli,
        NEWEST_CLI: newestCli(),
        ...(runtime === undefined ? {} : { CLI_RELEASE: runtime }),
        DB: database,
        LINK_KEY: yield* makeRandom('LinkKey').pipe(
          RemovalPolicy.protect(inProduction),
        ),
        COMMIT: process.env['CONNECT_COMMIT'] ?? 'local',
        DEPLOYED_AT: new Date().toISOString(),
      },
      assets: {
        runWorkerFirst: ['/rpc/*', '/auth', '/mcp', '/p/*', '/connect/*'],
      },
      tag: Output.map(table.snapshot, () => 'connections'),
    };
  }),
);
