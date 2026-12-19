import { Effect, Layer } from 'effect';
import { CheckedAbout } from '@kestack/connect-contracts/compatibility';
import { Replica } from '@kestack/replica-toolkit';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';

export const AboutCloud = Replica.single('about-cloud', {
  schema: CheckedAbout,
  persist: false,
  pollEvery: '5 seconds',
  fetch: () => Effect.flatMap(Cloud, ({ about }) => about),
});

export const AboutConnectServer = Replica.single('about-connect-server', {
  schema: CheckedAbout,
  persist: false,
  pollEvery: '5 seconds',
  fetch: () => Effect.flatMap(ConnectServer, ({ about }) => about),
});

export const replicaLayer = Layer.mergeAll(
  AboutCloud.layer,
  AboutConnectServer.layer,
);
