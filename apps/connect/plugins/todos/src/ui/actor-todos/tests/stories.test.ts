import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import { ConnectUiHost, UiComputer } from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import { Fake, FakeWorld, Story } from '@kestack/kabuki/fake';
import { QueryCache } from '@kestack/kabuki/query';
import { View } from '@kestack/kabuki/react';
import { Loading, Page, Router } from '@kestack/kabuki/routing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import todosServer from '../../../server/index.ts';
import { Todos, TodosShape } from '../index.ts';
import { stories } from '../stories/index.ts';

const ComputersState = Schema.Struct({
  online: Schema.Boolean,
  computers: Schema.Array(UiComputer),
});

type ComputersState = typeof ComputersState.Type;

const ready = (name: string, reachable = true) => ({
  name,
  status: { _tag: 'Ready' as const },
  reachable,
});

const initial: ComputersState = {
  online: true,
  computers: [
    {
      id: 'ada',
      name: 'Ada-MacBook',
      reachable: true,
      instances: [ready('default'), ready('work')],
    },
    {
      id: 'studio',
      name: 'Studio',
      reachable: true,
      instances: [ready('default')],
    },
    {
      id: 'nas',
      name: 'Basement NAS',
      reachable: false,
      instances: [ready('default', false)],
    },
  ],
};

const change =
  (state: SubscriptionRef.SubscriptionRef<ComputersState>, computer: string) =>
  (edit: (each: UiComputer) => UiComputer) =>
    Effect.flatMap(SubscriptionRef.get(state), (now) =>
      now.computers.some(({ id }) => id === computer)
        ? SubscriptionRef.set(state, {
            ...now,
            computers: now.computers.map((each) =>
              each.id === computer ? edit(each) : each,
            ),
          })
        : Effect.fail(`no Computer ${computer}`),
    );

const computers = Fake.make({
  name: 'computers',
  state: ComputersState,
  initial,
  controls: {
    InstanceDeleted: Fake.control(
      ComputersState,
      Schema.Struct({ computer: Schema.String, name: Schema.String }),
      ({ computer, name }, state) =>
        change(
          state,
          computer,
        )((each) => ({
          ...each,
          instances: each.instances.filter((one) => one.name !== name),
        })).pipe(
          Effect.andThen(
            Effect.flatMap(SubscriptionRef.get(state), (now) =>
              SubscriptionRef.set(state, {
                ...now,
                computers: now.computers.filter(
                  (each) => each.instances.length > 0,
                ),
              }),
            ),
          ),
        ),
    ),
    ComputerGoesAway: Fake.control(
      ComputersState,
      Schema.Struct({ computer: Schema.String }),
      ({ computer }, state) =>
        change(
          state,
          computer,
        )((each) => ({
          ...each,
          reachable: false,
          instances: each.instances.map((one) => ({
            ...one,
            reachable: false,
          })),
        })),
    ),
  },
  layer: (state) =>
    Layer.effect(
      ConnectUiHost,
      Effect.gen(function* () {
        const protocols = new Map<string, unknown>();
        for (const { id } of initial.computers)
          protocols.set(
            id,
            yield* inTab(todosServer as unknown as AnyPluginServer, {
              database: `todos-stories-${id}`,
              table: (source) => Memory.bind(source).layer,
            }).pipe(Effect.orDie),
          );
        return ConnectUiHost.of({
          instances: Stream.map(
            SubscriptionRef.changes(state),
            ({ online, computers }) => ({
              online,
              live: online,
              savedAt: 1_000,
              origins: {},
              computers,
            }),
          ),
          link: (at) => protocols.get(at.computer) as never,
          showStatus: () => Effect.void,
          toast: () => Effect.void,
          confirm: () => Effect.succeed(true),
          copy: () => Effect.void,
          open: () => Effect.void,
        });
      }),
    ),
});

const world = FakeWorld.make([computers], { stories });

const Root = Page.define({ pages: { todos: TodosShape } });
const RootLive = Root.build({ pages: { todos: Todos } });
const routes = Router.define(Root);
const app = Router.view(
  routes,
  View.make(RootLive, () => null),
);

const given = Layer.mergeAll(
  MemoryStore.make(),
  QueryCache.layer(),
  Loading.memory(routes, routes.loaders({})),
);

describe('Todos stories', () => {
  for (const { id } of Story.list(world.stories))
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(
              Story.headless(app, world, { url: '/', layer: given }),
              (stage) => Story.play(stage, id),
            ),
          ),
        );
        expect(report.failure).toBeNull();
      },
      20_000,
    );
});
