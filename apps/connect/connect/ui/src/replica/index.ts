import { Effect, Layer, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';

const Computer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  status: Schema.Union([
    Schema.TaggedStruct('Online', {
      address: Schema.String,
      key: Schema.String,
    }),
    Schema.TaggedStruct('Offline', { why: Schema.String }),
  ]),
});

export const KnownComputers = Replica.single('computers', {
  schema: Schema.Struct({ computers: Schema.Array(Computer) }),
  persist: false,
  pollEvery: '5 seconds',
  fetch: () =>
    Effect.flatMap(Cloud, ({ computers }) =>
      Effect.map(computers, (computers) => ({ computers })),
    ),
});

export const Hello = Replica.single('hello', {
  args: Schema.Struct({ address: Schema.String, key: Schema.String }),
  schema: Schema.Struct({ said: Schema.String }),
  persist: false,
  pollEvery: '30 seconds',
  fetch: (at) =>
    Effect.flatMap(ConnectServer, ({ hello }) =>
      Effect.map(hello(at), (said) => ({ said })),
    ),
});

export const replicaLayer = Layer.mergeAll(KnownComputers.layer, Hello.layer);

export type Computer = typeof Computer.Type;
