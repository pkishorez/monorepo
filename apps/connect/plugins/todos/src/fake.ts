import { Effect, Layer, Option, Schema, Stream, SubscriptionRef } from 'effect';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { fakeConnect, Plugin } from '@kestack/connect-plugin/ui';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { TodosPlugin } from './plugin.ts';
import server from './server/index.ts';
import { stories } from './ui/actor-todos/stories/index.ts';
import { TodoRows } from './ui/replica/index.ts';

const Written = Schema.Struct({
  computer: Schema.String,
  title: Schema.String,
});

const World = Schema.Struct({
  ...fakeConnect.fields,
  written: Schema.Array(Written),
});
type World = typeof World.Type;

const writtenOn = (
  state: SubscriptionRef.SubscriptionRef<World>,
  computer: string,
) =>
  SubscriptionRef.changes(state).pipe(
    Stream.map(({ written }) =>
      written.filter((each) => each.computer === computer),
    ),
    Stream.changesWith((one, other) => one.length === other.length),
  );

const serve =
  (state: SubscriptionRef.SubscriptionRef<World>) => (computer: string) =>
    Effect.gen(function* () {
      const { protocol, client } = yield* Effect.orDie(
        ServerPlugin.test(TodosPlugin, server, { computer }),
      );
      yield* Effect.forkScoped(
        Stream.runForEach(
          Stream.zipWithPrevious(writtenOn(state, computer)),
          ([before, now]) =>
            Effect.forEach(
              now.slice(
                Option.match(before, {
                  onNone: () => 0,
                  onSome: ({ length }) => length,
                }),
              ),
              ({ title }) => Effect.orDie(client.add_todo({ title })),
            ),
        ),
      );
      return protocol;
    });

export const connect = Fake.make({
  name: 'connect',
  state: World,
  initial: { ...fakeConnect.initial, written: [] },
  controls: {
    ...fakeConnect.controls(World),
    TodosWritten: Fake.control(
      World,
      Schema.Struct({
        computer: Schema.String,
        titles: Schema.Array(Schema.String),
      }).annotate({
        description:
          'Someone adds to-dos on one Computer, from another device or through an agent',
      }),
      ({ computer, titles }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          written: [
            ...now.written,
            ...titles.map((title) => ({ computer, title })),
          ],
        })),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.map(fakeConnect.serving(state, serve(state)), (given) =>
        Plugin.layer({ collections: [TodoRows], ...given }),
      ),
    ),
});

export const world = fakeConnect.withAgent(
  TodosPlugin,
  FakeWorld.make([connect], { stories }),
);
