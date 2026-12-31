import { createServer } from 'node:http';
import { join } from 'node:path';
import {
  NodeHttpPlatform,
  NodeHttpServer,
  NodeRuntime,
  NodeServices,
} from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import { SQLite } from '@kestack/std-toolkit/sqlite';
import { NodeSQLite } from '@kestack/std-toolkit/sqlite/node';
import { splitVersionedName } from '@kestack/std-toolkit/table';
import type { AppParts } from '../app-contract/index.ts';
import type { AppServerDefinition } from './define.ts';
import { runAppServer } from './run.ts';
import type { CardPage } from './tools.ts';

const DATABASE = 'app.sqlite';

const given = (name: string) => {
  const value = process.env[name];
  if (value === undefined || value === '')
    throw new Error(`${name} is missing: only Connect starts an app server`);
  return value;
};

export const runAppServerOnNode = <Parts extends AppParts, Name extends string>(
  definition: AppServerDefinition<Parts, Name>,
  cardPage?: CardPage,
): void =>
  NodeRuntime.runMain(
    Effect.scoped(
      runAppServer(definition, {
        cardPage,
        connect: { url: given('CONNECT_URL'), pass: given('APP_PASS') },
        listen: (port) =>
          NodeHttpServer.layer(createServer, {
            host: '127.0.0.1',
            port,
            gracefulShutdownTimeout: '1 second',
          }),
        disk: Layer.merge(NodeServices.layer, NodeHttpPlatform.layer),
        bindTable: (table, dataFolder, migrations) => {
          const at = {
            database: NodeSQLite.database({ path: join(dataFolder, DATABASE) }),
            tableName: splitVersionedName(table.meta.logicalName).name,
          };
          return {
            layer: SQLite.layer(table, at),
            setup: SQLite.setup(migrations, { ...at, mode: 'persistent' }),
          };
        },
      }),
    ),
  );
