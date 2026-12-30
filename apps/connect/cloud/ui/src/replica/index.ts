import { Effect, Layer, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import { Release } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import {
  DEVICE,
  ReduceMotion,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import {
  Cloud,
  CloudRefused,
  CloudUnreachable,
} from '../services/cloud/contract/index.ts';

export const AccountGroup = Replica.root().child(DEVICE.group);

export const RELEASE = 'release';

export const KnownRelease = Replica.single(RELEASE, {
  group: AccountGroup,
  schema: Release,
  error: Schema.Union([CloudRefused, CloudUnreachable]),
  refetchOnFocus: true,
  fetch: () => Effect.flatMap(Cloud, ({ release }) => release),
});

export const replicaLayer = Layer.merge(KnownRelease.layer, ReduceMotion.layer);

export { ReduceMotion };

export type { Release };
