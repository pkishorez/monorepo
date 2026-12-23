import { Layer } from 'effect';
import type { Bucket } from './releases/bucket/index.ts';
import type { ConnectTable } from '../db/index.ts';
import { computersLayer } from './computers/real/index.ts';
import { releasesLayer } from './releases/real/index.ts';

export const servicesLayer = ({
  table,
  bucket,
  site,
}: {
  readonly table: Layer.Layer<ConnectTable>;
  readonly bucket: Bucket;
  readonly site: string;
}) =>
  Layer.merge(computersLayer, releasesLayer(bucket, site)).pipe(
    Layer.provide(table),
  );
