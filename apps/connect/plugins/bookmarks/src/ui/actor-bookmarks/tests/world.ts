import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import {
  Computer,
  Phone,
  Plugin,
  Transports,
} from '@kestack/connect-plugin/ui';
import { Fake } from '@kestack/kabuki/fake';
import { BookmarksPlugin } from '../../../plugin.ts';
import { bookmarksServer } from '../../../server.ts';
import { fakeMeta } from '../../../tests/meta.ts';
import { BookmarksReplica } from '../index.ts';

const Shared = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  at: Schema.Finite,
});

const World = Schema.Struct({
  computers: Schema.Array(Computer),
  silent: Schema.Array(Schema.String),
  shared: Schema.Array(Shared),
  taken: Schema.Array(Schema.String),
});

type World = typeof World.Type;

export const COMPUTERS: World['computers'] = [
  { id: 'ada', name: 'Ada-MacBook', online: true },
  { id: 'studio', name: 'Studio', online: true },
  { id: 'nas', name: 'Basement NAS', online: false },
];

const edited =
  (state: SubscriptionRef.SubscriptionRef<World>, computer: string) =>
  (edit: (world: World) => World) =>
    Effect.flatMap(SubscriptionRef.get(state), (now) =>
      now.computers.some(({ id }) => id === computer)
        ? SubscriptionRef.set(state, edit(now))
        : Effect.fail(`no Computer ${computer}`),
    );

const Named = Schema.Struct({ computer: Schema.String });

const silenced = (
  state: SubscriptionRef.SubscriptionRef<World>,
  computer: string,
  answering: Layer.Layer<never>,
) =>
  Layer.unwrap(
    Effect.map(SubscriptionRef.get(state), ({ silent }) =>
      silent.includes(computer)
        ? Layer.effectContext(Effect.fail(`${computer} stopped answering`))
        : answering,
    ),
  );

export const computers = Fake.make({
  name: 'computers',
  state: World,
  initial: { computers: COMPUTERS, silent: [], shared: [], taken: [] },
  controls: {
    LinkShared: Fake.control(
      World,
      Schema.Struct({ url: Schema.String }).annotate({
        description:
          'Another app on the phone shares a link, and the Hub gives it to Bookmarks',
      }),
      ({ url }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          shared: [
            ...now.shared,
            { id: `link-${now.shared.length + 1}`, url, at: 0 },
          ],
        })),
    ),
    PluginTurnedOff: Fake.control(World, Named, ({ computer }, state) =>
      edited(
        state,
        computer,
      )((now) => ({
        ...now,
        computers: now.computers.filter(({ id }) => id !== computer),
      })),
    ),
    ComputerGoesAway: Fake.control(World, Named, ({ computer }, state) =>
      edited(
        state,
        computer,
      )((now) => ({
        ...now,
        computers: now.computers.map((each) =>
          each.id === computer ? { ...each, online: false } : each,
        ),
      })),
    ),
    ComputerStopsAnswering: Fake.control(World, Named, ({ computer }, state) =>
      edited(
        state,
        computer,
      )((now) => ({ ...now, silent: [...now.silent, computer] })),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const protocols = new Map<string, Layer.Layer<never>>();
        for (const { id } of COMPUTERS)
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
        const phone = Layer.succeed(Phone, {
          offers: Effect.succeed({
            feel: true,
            notify: true,
            download: false,
            links: true,
          }),
          feel: () => Effect.void,
          notify: () => Effect.void,
          links: SubscriptionRef.changes(state).pipe(
            Stream.flatMap((now) =>
              Stream.fromIterable(
                now.shared.filter(({ id }) => !now.taken.includes(id)),
              ),
            ),
            Stream.changesWith((a, b) => a.id === b.id),
          ),
          took: (id) =>
            SubscriptionRef.update(state, (now) => ({
              ...now,
              taken: [...now.taken, id],
            })),
        });
        return Plugin.layer({
          replicas: [BookmarksReplica],
          phone,
          transport: Transports.fake({
            session: SubscriptionRef.changes(state).pipe(
              Stream.map((now) => ({
                account: 'test',
                computers: now.computers,
              })),
              Stream.changesWith(
                (a, b) => JSON.stringify(a) === JSON.stringify(b),
              ),
            ),
            protocol: (computer) =>
              silenced(
                state,
                computer,
                protocols.get(computer) ??
                  Layer.effectContext(Effect.die(computer)),
              ) as never,
          }),
        });
      }),
    ),
});
