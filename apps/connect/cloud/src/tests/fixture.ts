import { Effect, Layer } from 'effect';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { connectTable } from '../db/index.ts';
import {
  catalogLayer,
  memoryBucket,
  packApp,
} from '../services/catalog/index.ts';
import { releasesLayer } from '../services/releases/index.ts';

export const SITE = 'https://cloud.test';

const NOW = {
  'connect-server/for-app-server': '1.2',
  'connect-ui/for-app-ui': '1.0',
};

const connect = (
  version: string,
  provides: { [contract: string]: string },
) => ({
  version,
  path: `/releases/connect/${version}/connect-server.mjs`,
  sha256: version.replace(/\./g, '').repeat(64).slice(0, 64),
  needsLauncher: '1.0',
  provides,
});

const RELEASES = {
  connect: [
    connect('2.0.0', NOW),
    connect('1.0.0', { 'connect-server/for-app-server': '1.2' }),
  ],
  launcher: { version: '1.0.0' },
} as const;

const todos = (version: string, needs: { [contract: string]: string }) =>
  packApp({
    manifest: {
      id: 'todos',
      name: 'Todos',
      icon: 'check',
      description: 'What to do',
      version,
      needs,
    },
    files: {
      'server.mjs': `export const todos = '${version}';`,
      'ui.mjs': `export const ui = '${version}';`,
    },
  });

export const bucket = await Effect.runPromise(
  Effect.map(
    Effect.all([
      todos('1.0.0', NOW),
      todos('1.10.0', NOW),
      todos('3.0.0', { ...NOW, 'connect-server/for-app-server': '1.5' }),
    ]),
    (packed) => memoryBucket(Object.assign({}, ...packed)),
  ),
);

export const freshServices = () =>
  Layer.mergeAll(
    Memory.bind(connectTable).layer,
    releasesLayer(Effect.succeed(RELEASES), SITE),
    catalogLayer(bucket, SITE),
  );
