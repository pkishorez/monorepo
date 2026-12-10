import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { Computer, Transport, Transports } from '@kestack/connect-plugin/ui';
import { Fake, FakeWorld, Story } from '@kestack/kabuki/fake';
import { BookmarksPlugin } from '../../../plugin.ts';
import { bookmarksServer } from '../../../server.ts';
import { fakeMeta } from '../../../tests/meta.ts';
import { Bookmarks } from '../index.ts';
import { stories } from '../stories/index.ts';

const Computers = Schema.Array(Computer);

const initial: typeof Computers.Type = [
  { id: 'ada', name: 'Ada-MacBook', online: true },
  { id: 'studio', name: 'Studio', online: true },
  { id: 'nas', name: 'Basement NAS', online: false },
];

const edited =
  (
    state: SubscriptionRef.SubscriptionRef<typeof Computers.Type>,
    computer: string,
  ) =>
  (edit: (computers: typeof Computers.Type) => typeof Computers.Type) =>
    Effect.flatMap(SubscriptionRef.get(state), (now) =>
      now.some(({ id }) => id === computer)
        ? SubscriptionRef.set(state, edit(now))
        : Effect.fail(`no Computer ${computer}`),
    );

const Named = Schema.Struct({ computer: Schema.String });

const computers = Fake.make({
  name: 'computers',
  state: Computers,
  initial,
  controls: {
    PluginTurnedOff: Fake.control(Computers, Named, ({ computer }, state) =>
      edited(state, computer)((now) => now.filter(({ id }) => id !== computer)),
    ),
    ComputerGoesAway: Fake.control(Computers, Named, ({ computer }, state) =>
      edited(
        state,
        computer,
      )((now) =>
        now.map((each) =>
          each.id === computer ? { ...each, online: false } : each,
        ),
      ),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const protocols = new Map<string, Layer.Layer<never>>();
        for (const { id } of initial)
          protocols.set(
            id,
            (yield* ServerPlugin.test(
              BookmarksPlugin,
              bookmarksServer(fakeMeta()),
              {
                computer: id,
              },
            ).pipe(Effect.orDie)).protocol as Layer.Layer<never>,
          );
        return Transports.fake({
          computers: state,
          protocol: (computer) =>
            (protocols.get(computer) ??
              Layer.effectContext(Effect.die(computer))) as never,
        });
      }),
    ) as Layer.Layer<Transport>,
});

const world = FakeWorld.make([computers], { stories });

describe('Bookmarks stories', () => {
  for (const { id } of Story.list(world.stories))
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(Story.headless(Bookmarks, world), (stage) =>
              Story.play(stage, id),
            ),
          ),
        );
        expect(report.failure).toBeNull();
      },
      20_000,
    );
});
