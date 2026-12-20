import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  ControlRefused,
  ListedScene,
  SceneRefused,
} from '../../../server/rpc/session/contract/index.ts';
import type { Branch } from '../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../contract/index.ts';

const App = Schema.Struct({
  scenes: Schema.Array(ListedScene),
  broken: Schema.Record(Schema.String, Schema.String),
});

const listed = (
  id: string,
  name: string,
  parent: string | null,
  actor: string,
): ListedScene => ({
  id,
  name,
  depth: id.split('/').length - 1,
  parent,
  actor,
  kind: id.includes(':') ? 'isolated' : 'app',
});

const ROOT: Branch = {
  address: 'Notes',
  actor: 'Notes',
  slot: null,
  state: 'Open',
  states: 1,
  busy: false,
  drawn: true,
  actions: { can: 0, all: 0 },
  children: [],
};

export const session = Fake.make({
  name: 'session',
  state: App,
  initial: {
    scenes: [
      listed('opens', 'Opens the notes', null, 'Notes'),
      listed('opens/writes-one', 'writes one', 'opens', 'Notes'),
      listed('Note:empty', 'Empty', null, 'Note'),
      listed('Note:empty/is-typed-in', 'is typed in', 'Note:empty', 'Note'),
    ],
    broken: {},
  },
  controls: {
    Broke: Fake.control(
      App,
      Schema.Struct({ id: Schema.String, reason: Schema.String }).annotate({
        description:
          'One of the app’s Scenes stops on the way from now on, saying why',
      }),
      ({ id, reason }, state) =>
        SubscriptionRef.update(state, (app) => ({
          ...app,
          broken: { ...app.broken, [id]: reason },
        })),
    ),
  },
  layer: (state) =>
    Layer.succeed(KabukiSession)({
      history: () => Stream.never,
      step: () => Effect.die('the notes app keeps no Steps'),
      look: () => Effect.die('the notes app is not looked into'),
      outline: () => Stream.concat(Stream.make(ROOT), Stream.never),
      actions: () => Stream.concat(Stream.make([]), Stream.never),
      mark: () => Stream.never,
      send: () => Effect.succeed('handled' as const),
      world: () => Stream.concat(Stream.make([]), Stream.never),
      control: ({ fake, control }) =>
        Effect.fail(
          new ControlRefused({ fake, control, reason: 'The app has no Fakes' }),
        ),
      startOver: () => Effect.void,
      link: () => Stream.never,
      scenes: () => Effect.map(SubscriptionRef.get(state), (app) => app.scenes),
      play: ({ id }) =>
        Effect.gen(function* () {
          const { scenes, broken } = yield* SubscriptionRef.get(state);
          const scene = scenes.find((one) => one.id === id);
          if (!scene)
            return yield* new SceneRefused({
              id,
              reason: `No Scene has the id ${id}`,
            });
          const reason = broken[id];
          return {
            id,
            kind: scene.kind ?? 'app',
            ok: reason === undefined,
            scenes: [],
            failure:
              reason === undefined
                ? null
                : { scene: id, step: null, reason, address: null },
          };
        }),
    }),
});
