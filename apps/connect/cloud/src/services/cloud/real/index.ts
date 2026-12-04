import { Effect, Layer } from 'effect';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { AppApi, APP_PATH } from '../../../server/rpc/app/contract/index.ts';
import { Cloud } from '../contract/index.ts';

export const cloudLayer = Layer.unwrap(
  Effect.sync(() =>
    Layer.effect(Cloud, versionedClient(AppApi)).pipe(
      Layer.provide(
        client(AppApi, { url: new URL(APP_PATH, location.origin).href }),
      ),
    ),
  ),
);
