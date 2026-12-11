import { Effect, Layer, Schema } from 'effect';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { fakeConnect, Plugin } from '@kestack/connect-plugin/ui';
import { Fake } from '@kestack/kabuki/fake';
import { BookmarksPlugin } from '../../../plugin.ts';
import { bookmarksServer } from '../../../server.ts';
import { fakeMeta } from '../../../tests/meta.ts';
import { BookmarksReplica } from '../index.ts';

const World = Schema.Struct(fakeConnect.fields);

const serve = (computer: string) =>
  ServerPlugin.test(BookmarksPlugin, bookmarksServer(fakeMeta()), {
    computer,
  }).pipe(
    Effect.orDie,
    Effect.map(({ protocol }) => protocol),
  );

export const connect = Fake.make({
  name: 'connect',
  state: World,
  initial: fakeConnect.initial,
  controls: fakeConnect.controls(World),
  layer: (state) =>
    Layer.unwrap(
      Effect.map(fakeConnect.serving(state, serve), (given) =>
        Plugin.layer({ replicas: [BookmarksReplica], ...given }),
      ),
    ),
});
