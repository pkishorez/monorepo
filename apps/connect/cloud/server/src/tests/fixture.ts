import { createHash } from 'node:crypto';
import { Effect } from 'effect';
import type { Layer } from 'effect';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { memoryBucket } from '../services/releases/bucket/index.ts';
import { connectTable } from '../db/index.ts';
import {
  builtApp,
  publish,
  publishLocally,
} from '../services/releases/publish/index.ts';
import { servicesLayer } from '../services/index.ts';

export const SITE = 'https://cloud.test';

export const PROVIDES = {
  'connect-server/for-app-server': '1.2',
  'cloud-ui/for-app-ui': '1.0',
};

export const connect = (
  version: string,
  file = `Connect ${version}`,
  provides: { readonly [contract: string]: string } = PROVIDES,
) => ({
  release: {
    version,
    needsLauncher: '1.0',
    provides,
    sha256: createHash('sha256').update(file).digest('hex'),
  },
  file,
});

export const app = (
  id: string,
  version: string,
  { needs = PROVIDES, server = `${id} ${version}, on a computer` } = {},
) =>
  builtApp(
    { id, name: id.toUpperCase(), icon: id, description: '', version, needs },
    {
      server,
      ui: `${id} ${version}, in the UI`,
      manifest: JSON.stringify({ id, version }),
    },
  );

export const freshCloud = () => {
  const bucket = memoryBucket();
  const services = servicesLayer({
    table: Memory.bind(connectTable).layer,
    bucket,
    site: SITE,
  });
  return {
    bucket,
    services,
    publish: (built: Parameters<typeof publish>[1]) =>
      Effect.runPromise(publish(bucket, built)),
    publishLocally: (built: Parameters<typeof publish>[1]) =>
      Effect.runPromise(publishLocally(bucket, built)),
    run: <A, E>(
      work: Effect.Effect<A, E, Layer.Success<typeof services>>,
    ): Promise<A> => Effect.runPromise(Effect.provide(work, services)),
  };
};
