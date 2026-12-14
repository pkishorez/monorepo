import { makeRandom, Stage } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Output from 'alchemy/Output';
import { Effect } from 'effect';
import { Site } from '@kestack/web-platform/app/alchemy';
import { D1 } from '@kestack/std-toolkit/alchemy';
import { cloudTable } from '@kestack/connect-cloud/server';
import { minCli } from './cli-version.ts';
import { AuthWorker, CONNECT, where } from './stage.ts';

export const ConnectCloudDatabase = Cloudflare.D1.Database(
  'ConnectCloudDatabase',
  Effect.gen(function* () {
    const stage = yield* Stage;
    return { name: `connect-cloud-${stage}` };
  }),
);

const zoneId = () => {
  const id = process.env['CONNECT_ZONE_ID'];
  if (id === undefined || id === '')
    throw new Error(`CONNECT_ZONE_ID is not set: the id of ${CONNECT.zone}`);
  return id;
};

const doorRoutes = (stage: string) => [
  stage === 'prod'
    ? `*-plugin.${CONNECT.zone}/*`
    : `*-plugin-${stage}.${CONNECT.zone}/*`,
];

const EveryName = Effect.gen(function* () {
  const at = yield* where;
  if (at.stage !== 'prod' || at.domain() === undefined) return;
  yield* Cloudflare.DNS.Record('EveryName', {
    zoneId: zoneId(),
    name: `*.${CONNECT.zone}`,
    type: 'AAAA',
    content: '100::',
    proxied: true,
  });
});

export const ConnectCloud = Site({ ...CONNECT, id: 'ConnectCloud' }, () =>
  Effect.gen(function* () {
    const at = yield* where;
    const deployed = at.domain() !== undefined;
    const database = yield* ConnectCloudDatabase;
    const table = yield* D1.table('ConnectionsTable', {
      table: cloudTable,
      database,
      mode: 'persistent',
    });
    yield* EveryName;
    return {
      main: './src/worker.ts',
      env: {
        VITE_AUTH_URL: at.authUrl,
        ...(at.url() === undefined ? {} : { VITE_CONNECT_URL: at.url()! }),
        AUTH_URL: at.authUrl,
        ...(deployed ? { AUTH: yield* AuthWorker } : {}),
        ALLOWED_ORIGINS: at.origins,
        HOST_STAGE: deployed && at.stage !== 'prod' ? at.stage : '',
        MIN_CLI: yield* minCli,
        DB: ConnectCloudDatabase,
        LINK_KEY: yield* makeRandom('LinkKey'),
        COMMIT: process.env['CONNECT_COMMIT'] ?? 'local',
        DEPLOYED_AT: new Date().toISOString(),
      },
      ...(deployed
        ? {
            routes: doorRoutes(at.stage).map((pattern) => ({
              pattern,
              zoneId: zoneId(),
            })),
          }
        : {}),
      assets: {
        runWorkerFirst: [
          '/',
          '/rpc/*',
          '/auth',
          '/c/*',
          '/computers',
          '/ui/*',
          '/connect/*',
        ],
      },
      tag: Output.map(table.snapshot, () => 'connections'),
    };
  }),
);
