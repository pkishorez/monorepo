import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  Link,
  ListedScene,
  SceneRefused,
} from '../../../server/rpc/session/contract/index.ts';
import type {
  Action,
  Branch,
  FakeNow,
  Looked,
} from '../../../server/rpc/session/contract/index.ts';
import { DEVTOOLS_PATH } from '../../../server/rpc/contract/index.ts';
import { KabukiSession } from '../contract/index.ts';

const App = Schema.Struct({
  scenes: Schema.Array(ListedScene),
  broken: Schema.Record(Schema.String, Schema.String),
  link: Link,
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
  kind: 'app',
});

const BARE = { kind: 'struct', fields: [] } as const;

const NOTE: Branch = {
  address: 'Notes/note',
  actor: 'Note',
  slot: 'note',
  state: 'Open',
  states: 2,
  busy: false,
  drawn: true,
  actions: { can: 1, all: 1 },
  children: [],
};

const ROOT: Branch = {
  address: 'Notes',
  actor: 'Notes',
  slot: null,
  state: 'Open',
  states: 1,
  busy: false,
  drawn: true,
  actions: { can: 0, all: 0 },
  children: [NOTE],
};

const PIN: Action = {
  tag: 'Pinned',
  title: 'Pin',
  description: 'Keeps the note on top',
  payload: BARE,
  can: true,
};

const CLOCK: FakeNow = {
  name: 'clock',
  state: BARE,
  value: { hour: 9 },
  initial: { hour: 8 },
  controls: [{ name: 'SkipAnHour', payload: BARE }],
};

const lookedAt = (address: string): Looked => ({
  at: 0,
  address,
  actor: address.split('/').at(-1) === 'note' ? 'Note' : 'Notes',
  slot: null,
  state: 'Open',
  states: ['Open', 'Shut'],
  data: {},
  model: { title: 'Groceries', lines: ['Buy milk'] },
  workers: [],
  provides: [],
  takes: [],
});

const named = (name: string): Link => ({
  status: 'Connected',
  name,
  devtools: null,
  url: DEVTOOLS_PATH,
  reason: null,
});

export const session = Fake.make({
  name: 'session',
  state: App,
  initial: {
    scenes: [
      listed('opens', 'Opens the notes', null, 'Notes'),
      listed('opens/writes-one', 'writes one', 'opens', 'Notes'),
    ],
    broken: {},
    link: named('notes'),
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
    Linked: Fake.control(
      App,
      Schema.Struct({
        status: Link.fields.status,
        reason: Schema.optionalKey(Schema.String),
      }).annotate({
        description:
          'DevTools now says this of the page: another tab holds its name, took it over, DevTools is not running, or it refused the page and why',
      }),
      ({ status, reason }, state) =>
        SubscriptionRef.update(state, (app) => ({
          ...app,
          link: { ...app.link, status, reason: reason ?? null },
        })),
    ),
  },
  layer: (state) =>
    Layer.succeed(KabukiSession)({
      history: () => Stream.never,
      step: () => Effect.die('the notes app keeps no Steps'),
      look: ({ address }) => Effect.succeed(lookedAt(address)),
      outline: () => Stream.concat(Stream.make(ROOT), Stream.never),
      actions: () => Stream.concat(Stream.make([PIN]), Stream.never),
      mark: () => Stream.never,
      send: () => Effect.succeed('handled' as const),
      world: () => Stream.concat(Stream.make([CLOCK]), Stream.never),
      control: () => Effect.succeed('done' as const),
      startOver: () => Effect.void,
      link: () => Stream.map(SubscriptionRef.changes(state), (app) => app.link),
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
      evaluate: ({ code }) =>
        Effect.succeed(
          code.trimStart().startsWith('throw')
            ? { error: { message: 'It broke' } }
            : { value: { lines: 2 } },
        ),
      takeOver: () =>
        SubscriptionRef.update(state, (app) => ({
          ...app,
          link: { ...app.link, status: 'Connected' as const },
        })),
      rename: ({ name }) =>
        SubscriptionRef.update(state, (app) => ({
          ...app,
          link: named(name ?? 'quiet-otter'),
        })),
      retry: () => Effect.void,
      dialAt: ({ url }) =>
        SubscriptionRef.update(state, (app) => ({
          ...app,
          link: {
            ...app.link,
            status: 'Connected' as const,
            url: url ?? DEVTOOLS_PATH,
          },
        })),
      pick: () => Effect.succeed({ address: NOTE.address }),
    }),
});
