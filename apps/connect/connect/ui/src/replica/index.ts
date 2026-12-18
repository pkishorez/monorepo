import { Effect, Layer, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';

const schema = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  description: Schema.String,
});

export const AboutCloud = Replica.single('about-cloud', {
  schema,
  persist: false,
  pollEvery: '5 seconds',
  fetch: () => Effect.flatMap(Cloud, ({ about }) => about),
});

export const AboutConnectServer = Replica.single('about-connect-server', {
  schema,
  persist: false,
  pollEvery: '5 seconds',
  fetch: () => Effect.flatMap(ConnectServer, ({ about }) => about),
});

export const replicaLayer = Layer.mergeAll(
  AboutCloud.layer,
  AboutConnectServer.layer,
);
