import { Effect, Layer } from 'effect';
import { HUB_PATH, HubApi } from '@kestack/connect-cloud-contract/hub';
import { VERSION_HEADER } from '@kestack/connect-cloud-contract/heartbeat';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { SignIn } from '../../sign-in/contract/index.js';
import { Hub } from '../contract/index.js';

const at = (base: string, path: string) => `${base.replace(/\/+$/, '')}${path}`;

export const layer = (options: HubOptions) =>
  Layer.unwrap(
    Effect.map(SignIn, ({ signing }) =>
      Layer.effect(Hub, versionedClient(HubApi)).pipe(
        Layer.provide(
          client(HubApi, {
            url: at(options.cloud, HUB_PATH),
            headers: { [VERSION_HEADER]: options.version },
          }),
        ),
        Layer.provide(signing),
      ),
    ),
  );

export interface HubOptions {
  readonly cloud: string;
  readonly version: string;
}
