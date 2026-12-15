import { Effect, Layer, Schema } from 'effect';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { fakeConnect, Plugin } from '@kestack/connect-plugin/ui';
import { Fake } from '@kestack/kabuki/fake';
import { TodosPlugin } from '../../../plugin.ts';
import server from '../../../server/index.ts';
import { TodoRows } from '../../replica/index.ts';

const World = Schema.Struct(fakeConnect.fields);

const serve = (computer: string) =>
  ServerPlugin.test(TodosPlugin, server, { computer }).pipe(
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
        Plugin.layer({ collections: [TodoRows], ...given }),
      ),
    ),
});
