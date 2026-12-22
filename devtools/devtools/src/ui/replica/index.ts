import { Effect, Layer, Option, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import type { ReplicaResult } from '@kestack/replica-toolkit';
import { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import { DevtoolsServer } from '../services/devtools-server/contract/index.js';

const Live = Schema.Struct({ sessions: Schema.Array(KabukiSessionSummary) });

export const KabukiSessions = Replica.single('kabuki-sessions', {
  schema: Live,
  persist: false,
  sync: () =>
    Sync.snapshot<typeof Live.Type, DevtoolsServer>({
      subscribe: () =>
        Stream.unwrap(
          Effect.map(DevtoolsServer, ({ sessions }) => sessions),
        ).pipe(Stream.map((sessions) => [{ sessions }])),
    }),
});

export const Preferences = Replica.collection('preferences', {
  schema: Schema.Struct({ name: Schema.String, value: Schema.Unknown }),
  id: 'name',
});

export const ChosenPreferences = Replica.query('ChosenPreferences', {
  requires: { preferences: Preferences },
  args: Schema.Struct({}),
  query:
    (_, { preferences }) =>
    (q) =>
      q.from({ preference: preferences.at() }),
});

type Chosen = ReplicaResult<
  ReadonlyArray<{ readonly name: string; readonly value: unknown }>
>;

export const preference = <A, I>(
  name: string,
  schema: Schema.Codec<A, I>,
  fallback: NoInfer<A>,
) => {
  const decode = Schema.decodeUnknownOption(schema);
  const encode = Schema.encodeSync(schema);
  return {
    loaded: (chosen: Chosen) => chosen._tag !== 'Pending',
    chosen: (chosen: Chosen): A => {
      const rows = chosen._tag === 'Pending' ? null : chosen.value;
      const found = rows?.find((row) => row.name === name);
      return found === undefined
        ? fallback
        : Option.getOrElse(decode(found.value), () => fallback);
    },
    row: (value: A) => ({ name, value: encode(value) }),
  };
};

export const replicaLayer = Layer.mergeAll(
  KabukiSessions.layer,
  Preferences.layer,
);

export { sessionsIn, sessionsRead } from './sessions.js';

export type { Chosen };
export type { SeenSessions, SessionsRead } from './sessions.js';
