import { Layer } from 'effect';
import type { Bucket } from '@kestack/connect-releases';
import type { ConnectTable } from '../db/index.ts';
import { computersLayer } from './computers/real/index.ts';
import { releasesLayer } from './releases/real/index.ts';

export const servicesLayer = ({
  table,
  bucket,
  production,
  site,
}: {
  readonly table: Layer.Layer<ConnectTable>;
  readonly bucket: Bucket;
  readonly production: Bucket | null;
  readonly site: string;
}) =>
  Layer.merge(computersLayer, releasesLayer({ bucket, production, site })).pipe(
    Layer.provide(table),
  );
