import {
  Clock,
  Duration,
  Effect,
  Layer,
  Schedule,
  Schema,
  Stream,
} from 'effect';
import { RpcClient } from 'effect/rpc';
import { eq } from '@tanstack/db';
import { Accounts } from '@kestack/auth-toolkit/client';
import { ComputerApi } from '@kestack/connect/computer';
import { nextUlid } from '@kestack/std-toolkit/core';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  Replica,
  type Strategy,
  type Wire,
} from '@kestack/std-toolkit/replica';
import {
  type CatalogPlugin,
  type Connection,
} from '../../../server/rpc/app/contract/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Network } from '../../../services/network/contract/index.ts';
import { Reach } from '../../../services/reach/contract/index.ts';
import {
  CATALOG_EVERY,
  type Computer,
  Instance,
  type InstanceChange,
  LIST_EVERY,
  LOG_KEPT,
  type Offered,
  reasonOf,
} from './saved.ts';

export const SavedComputer = EntityESchema.make('Computer', 'id', {
  name: Schema.String,
  version: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  instances: Schema.Array(Instance),
})
  .evolve('v2', { trusted: Schema.Array(Schema.String) }, (v1) => ({
    ...v1,
    trusted: [],
  }))
  .build();

export const SavedPlugin = EntityESchema.make('Plugin', 'name', {
  about: Schema.String,
  mcp: Schema.Boolean,
  hash: Schema.String,
  minConnect: Schema.String,
}).build();

export const SavedLog = EntityESchema.make('Log', 'id', {
  computer: Schema.String,
  plugin: Schema.String,
  name: Schema.String,
  lines: Schema.Array(Schema.String),
}).build();

export const computerOf = (connection: Connection): Computer => ({
  id: connection.id,
  name: connection.displayName ?? connection.name,
  version: connection.version,
  url: connection.url,
  key: connection.key,
  lastSeen: connection.lastSeen,
  outdated: connection.outdated,
  instances: connection.instances,
  trusted: connection.trusted,
});

export const offeredOf = (plugin: CatalogPlugin): Offered => ({
  name: plugin.name,
  about: plugin.about,
  mcp: plugin.mcp,
  hash: plugin.hash,
  minConnect: plugin.minConnect,
});

export const logIdOf = (at: {
  readonly computer: string;
  readonly plugin: string;
  readonly name: string;
}) => `${at.computer}/${at.plugin}/${at.name}`;

type Saveable = typeof SavedComputer | typeof SavedPlugin | typeof SavedLog;

const wireOf = <S extends Saveable>(
  schema: S,
  value: S['Type'],
  deleted = false,
) =>
  Effect.gen(function* () {
    const encoded = yield* Schema.encodeEffect(
      schema.schema as unknown as Schema.Codec<unknown, unknown>,
    )(value);
    return {
      value: encoded,
      meta: {
        _e: schema.name,
        _v: schema.latestVersion,
        _d: deleted,
        _u: yield* nextUlid,
      },
    } satisfies Wire;
  });

const Listing = Schema.Struct({
  at: Schema.Finite,
  kept: Schema.Record(Schema.String, Schema.String),
});
type Listing = typeof Listing.Type;

const listing = <S extends Saveable, R>(
  schema: S,
  every: Duration.Input,
  read: Effect.Effect<ReadonlyArray<S['Type']>, unknown, R>,
): Strategy<string, Listing, R> => ({
  name: 'listing',
  state: Listing,
  initial: { at: 0, kept: {} },
  run: ({ state }) => {
    let kept = state.kept;
    const id = (row: S['Type']) =>
      String((row as Record<string, unknown>)[schema.idField]);
    const answer = Effect.gen(function* () {
      const rows = yield* Effect.mapError(
        read,
        (error) => new Error(`Connect Cloud didn’t answer: ${reasonOf(error)}`),
      );
      const next: Record<string, string> = {};
      const entities: Array<Wire> = [];
      for (const row of rows) {
        const wire = yield* wireOf(schema, row);
        const text = JSON.stringify(wire.value);
        next[id(row)] = text;
        if (kept[id(row)] !== text) entities.push(wire);
      }
      for (const [gone, text] of Object.entries(kept)) {
        if (gone in next) continue;
        entities.push({
          value: JSON.parse(text) as unknown,
          meta: {
            _e: schema.name,
            _v: schema.latestVersion,
            _d: true,
            _u: yield* nextUlid,
          },
        });
      }
      kept = next;
      return {
        entities,
        state: { at: yield* Clock.currentTimeMillis, kept },
      };
    });
    return Stream.fromEffect(answer).pipe(
      Stream.repeat(Schedule.spaced(every)),
    );
  },
});

const activeIs = (key: string) =>
  Stream.unwrap(
    Effect.map(Accounts, ({ state }) =>
      Stream.map(
        state,
        (now) => now._tag === 'SignedIn' && now.active.id === key,
      ),
    ),
  );

const gateOf = ({ key }: { readonly key: string }) =>
  key === ''
    ? Stream.make(false)
    : Stream.unwrap(
        Effect.map(Network, ({ online }) =>
          Stream.zipLatestWith(
            online,
            activeIs(key),
            (on, active) => on && active,
          ),
        ),
      );

const listed = Effect.flatMap(Cloud, (cloud) => cloud.List()).pipe(
  Effect.map((connections) => connections.map(computerOf)),
);

const catalog = Effect.flatMap(Cloud, (cloud) => cloud.Catalog()).pipe(
  Effect.map((plugins) => plugins.map(offeredOf)),
);

export const Saved = Replica.make('connect', {
  key: Schema.String,
  gate: gateOf,
  gcTime: '1 minute',
  collections: {
    computers: {
      schema: SavedComputer,
      sync: listing(SavedComputer, LIST_EVERY, listed),
    },
    plugins: {
      schema: SavedPlugin,
      sync: listing(SavedPlugin, CATALOG_EVERY, catalog),
    },
    logs: { schema: SavedLog },
  },
});

const Opened = Schema.Struct({
  account: Schema.String,
  opened: Schema.Finite,
});

export const SavedComputers = Replica.read('SavedComputers', {
  uses: [Saved],
  args: Opened,
  query:
    ({ account }) =>
    (q) =>
      q
        .from({ computer: Saved.at(account).computers })
        .orderBy(({ computer }) => computer.name, 'asc'),
});

export const SavedPlugins = Replica.read('SavedPlugins', {
  uses: [Saved],
  args: Opened,
  query:
    ({ account }) =>
    (q) =>
      q
        .from({ plugin: Saved.at(account).plugins })
        .orderBy(({ plugin }) => plugin.name, 'asc'),
});

export const SavedLogs = Replica.read('SavedLogs', {
  uses: [Saved],
  args: Schema.Struct({ account: Schema.String, id: Schema.String }),
  query:
    ({ account, id }) =>
    (q) =>
      q
        .from({ log: Saved.at(account).logs })
        .where(({ log }) => eq(log.id, id)),
});

type Changing = {
  readonly account: string;
  readonly computer: string;
  readonly change: InstanceChange;
};

const changed = (instances: Computer['instances'], change: InstanceChange) => {
  const at = (each: Computer['instances'][number]) =>
    each.plugin === change.plugin && each.name === change.name;
  switch (change._tag) {
    case 'Add':
      return [
        ...instances,
        {
          plugin: change.plugin,
          name: change.name,
          runner: change.runner,
          running: true,
          hash: '',
          status: null,
        },
      ];
    case 'Delete':
      return instances.filter((each) => !at(each));
    case 'Stop':
    case 'Start':
      return instances.map((each) =>
        at(each)
          ? { ...each, running: change._tag === 'Start', status: null }
          : each,
      );
  }
};

const asked = (computer: string, change: InstanceChange) =>
  Effect.gen(function* () {
    const cloud = yield* Cloud;
    const at = { id: computer, plugin: change.plugin, name: change.name };
    switch (change._tag) {
      case 'Add':
        return yield* cloud.AddInstance({ ...at, runner: change.runner });
      case 'Stop':
        return yield* cloud.StopInstance(at);
      case 'Start':
        return yield* cloud.StartInstance(at);
      case 'Delete':
        return yield* cloud.DeleteInstance(at);
    }
  });

const reportNow = (computer: Computer | undefined) =>
  computer === undefined || computer.url === null
    ? Effect.void
    : Effect.gen(function* () {
        const reach = yield* Reach;
        const protocol = yield* Layer.build(
          reach.computer({
            id: computer.id,
            url: computer.url!,
            key: computer.key,
          }),
        );
        const api = yield* RpcClient.make(ComputerApi).pipe(
          Effect.provideContext(protocol),
        );
        yield* api.ReportNow();
      }).pipe(
        Effect.scoped,
        Effect.timeout(Duration.seconds(3)),
        Effect.ignore,
      );

export const ChangeInstance = Replica.mutation('ChangeInstance', {
  uses: [Saved],
  optimistic: ({ account, computer, change }: Changing) => {
    const computers = Saved.at(account).computers;
    if (computers.get(computer) === undefined) return;
    computers.update(computer, (draft) => {
      (draft as { instances: Computer['instances'] }).instances = changed(
        draft.instances,
        change,
      );
    });
  },
  into: ({ account }: Changing) => [Saved.at(account)],
  run: ({ account, computer, change }: Changing) =>
    Effect.gen(function* () {
      yield* asked(computer, change);
      const row = Saved.at(account).computers.get(computer);
      yield* reportNow(row as Computer | undefined);
      const cloud = yield* Cloud;
      const found = (yield* cloud.List()).find((each) => each.id === computer);
      return found === undefined
        ? []
        : [yield* wireOf(SavedComputer, computerOf(found))];
    }),
});

export const SaveLog = Replica.mutation('SaveLog', {
  uses: [Saved],
  into: ({ account }: { readonly account: string }) => [Saved.at(account)],
  run: ({
    computer,
    plugin,
    name,
    lines,
  }: {
    readonly account: string;
    readonly computer: string;
    readonly plugin: string;
    readonly name: string;
    readonly lines: ReadonlyArray<string>;
  }) =>
    Effect.map(
      wireOf(SavedLog, {
        id: logIdOf({ computer, plugin, name }),
        computer,
        plugin,
        name,
        lines: lines.slice(-LOG_KEPT),
      }),
      (wire) => [wire],
    ),
});

type Trusting = {
  readonly account: string;
  readonly computer: string;
  readonly plugin: string;
  readonly trusted: boolean;
};

export const TrustPlugin = Replica.mutation('TrustPlugin', {
  uses: [Saved],
  optimistic: ({ account, computer, plugin, trusted }: Trusting) => {
    const computers = Saved.at(account).computers;
    if (computers.get(computer) === undefined) return;
    computers.update(computer, (draft) => {
      const others = draft.trusted.filter((name) => name !== plugin);
      (draft as { trusted: ReadonlyArray<string> }).trusted = trusted
        ? [...others, plugin]
        : others;
    });
  },
  into: ({ account }: Trusting) => [Saved.at(account)],
  run: ({ computer, plugin, trusted }: Trusting) =>
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      yield* cloud.Trust({ id: computer, plugin, trusted });
      const found = (yield* cloud.List()).find((each) => each.id === computer);
      return found === undefined
        ? []
        : [yield* wireOf(SavedComputer, computerOf(found))];
    }),
});
