import { Effect, Layer, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import { ConnectUi } from '../services/connect-ui/contract/index.ts';
import { TodosServer } from '../services/todos-server/contract/index.ts';

const schema = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  description: Schema.String,
});

export const AboutConnectUi = Replica.single('about-connect-ui', {
  schema,
  persist: false,
  pollEvery: '5 seconds',
  fetch: () => Effect.flatMap(ConnectUi, ({ about }) => about),
});

export const AboutTodosServer = Replica.single('about-todos-server', {
  schema,
  persist: false,
  pollEvery: '5 seconds',
  fetch: () => Effect.flatMap(TodosServer, ({ about }) => about),
});

export const replicaLayer = Layer.mergeAll(
  AboutConnectUi.layer,
  AboutTodosServer.layer,
);
