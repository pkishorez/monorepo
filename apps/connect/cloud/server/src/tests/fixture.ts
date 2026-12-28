import { Effect } from 'effect';
import type { Layer } from 'effect';
import { memoryBucket, publish, writeLatest } from '@kestack/connect-releases';
import type { Bucket, Built } from '@kestack/connect-releases';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { connectTable } from '../db/index.ts';
import { servicesLayer } from '../services/index.ts';

export const SITE = 'https://cloud.test';

export const app = (id: string, version = '1'): Built['apps'][number] => ({
  id,
  name: id.toUpperCase(),
  icon: id,
  description: '',
  connect: 1,
  server: `${id} ${version}, on a computer`,
  ui: `${id} ${version}, in the UI`,
});

export const builtFor = (
  number: number,
  connect: string,
  ...apps: Built['apps']
): Built => ({
  connect: {
    number,
    launcher: 1,
    server: `Connect ${connect}, on a computer`,
    ui: `Connect ${connect}, in the UI`,
  },
  apps: apps.map((app) => ({ ...app, connect: number })),
});

export const built = (connect: string, ...apps: Built['apps']) =>
  builtFor(1, connect, ...apps);

export const freshCloud = (production: Bucket | null = null) => {
  const bucket = memoryBucket();
  const services = servicesLayer({
    table: Memory.bind(connectTable).layer,
    bucket,
    production,
    site: SITE,
  });
  return {
    bucket,
    services,
    offer: (files: Built) =>
      Effect.runPromise(
        Effect.flatMap(publish(bucket, files), (hash) =>
          writeLatest(bucket, hash),
        ),
      ),
    run: <A, E>(
      work: Effect.Effect<A, E, Layer.Success<typeof services>>,
    ): Promise<A> => Effect.runPromise(Effect.provide(work, services)),
  };
};
