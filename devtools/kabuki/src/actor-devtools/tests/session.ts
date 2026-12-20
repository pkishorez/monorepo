import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { Runtime } from '@kestack/kabuki';
import type {
  Action,
  Branch,
  ControlAsked,
  FakeNow,
  ListedScene,
  Report,
  SendAsked,
  Told,
} from '../../services/kabuki-session/contract/index.ts';
import { KabukiSession } from '../../services/kabuki-session/contract/index.ts';
import { ControlRefused } from '../../server/rpc/session/contract/index.ts';
import { Page } from '../../services/page/contract/index.ts';
import type { Kept } from '../../services/page/contract/index.ts';
import { Devtools } from '../index.ts';
import type { Shown } from '../index.ts';

export const branch = (
  address: string,
  given: Partial<Branch> = {},
): Branch => ({
  address,
  actor: address.split('/').at(-1)!,
  slot: null,
  state: 'Open',
  states: 2,
  busy: false,
  drawn: true,
  actions: { can: 1, all: 2 },
  children: [],
  ...given,
});

const todo = (key: string) =>
  branch(`App/todos/${key}`, { actor: 'Todo', slot: 'todos', key });

export const TREE = branch('App', {
  children: [
    branch('App/header', { actor: 'Header', slot: 'header', states: 0 }),
    ...['a', 'b', 'c', 'd'].map(todo),
  ],
});

const bare = { kind: 'struct', fields: [] } as const;

const actionsAt = (address: string): ReadonlyArray<Action> => [
  {
    tag: 'SignedOut',
    description: `Signs out of ${address}`,
    payload: bare,
    can: true,
  },
  {
    tag: 'Renamed',
    title: 'Rename',
    description: 'Gives it another name',
    payload: {
      kind: 'struct',
      fields: [
        {
          name: 'to',
          optional: false,
          nullable: false,
          shape: { kind: 'text' },
        },
      ],
    },
    can: false,
    states: ['Shut'],
  },
];

export const CLOCK: FakeNow = {
  name: 'clock',
  state: bare,
  value: { hour: 9, notes: [] },
  initial: { hour: 8, notes: [] },
  controls: [
    { name: 'SkipAnHour', payload: bare },
    { name: 'Break', payload: bare },
  ],
};

const scene = (id: string, parent: string | null): ListedScene => ({
  id,
  name: id.split('/').at(-1)!.split(':').at(-1)!.replaceAll('-', ' '),
  depth: id.split('/').length - 1,
  parent,
  actor: id.includes(':') ? id.split(':')[0]! : 'App',
  kind: id.includes(':') ? 'isolated' : 'app',
});

const SCENES = [
  scene('opens', null),
  scene('opens/signs-in', 'opens'),
  scene('opens/breaks', 'opens'),
  scene('Account:signed-in', null),
  scene('Account:signed-in/breaks', 'Account:signed-in'),
];

const reportOf = (id: string): Report => ({
  id,
  ok: !id.endsWith('breaks'),
  scenes: [],
  failure: id.endsWith('breaks')
    ? { scene: id, step: 0, reason: 'it never broke', address: null }
    : null,
});

export const TOLD: Told = {
  now: {
    head: 1,
    previewing: null,
    running: true,
    failure: null,
    url: 'http://localhost/',
    revision: 0,
  },
  epoch: 'one',
  entries: [],
  roots: [],
};

export const settle = Effect.gen(function* () {
  for (let at = 0; at < 60; at++) yield* Effect.yieldNow;
});

export const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

export const SHOWN: Shown = {
  size: 'half',
  tab: 'inside',
  inline: false,
};

export const devtools = (
  shown: Partial<Shown> = {},
  fakes: ReadonlyArray<FakeNow> = [CLOCK],
) =>
  Effect.gen(function* () {
    const tree = yield* SubscriptionRef.make<Branch>(TREE);
    const history = yield* SubscriptionRef.make<Told>(TOLD);
    const world = yield* SubscriptionRef.make<ReadonlyArray<FakeNow>>(fakes);
    const sent: Array<SendAsked> = [];
    const controlled: Array<ControlAsked> = [];
    const played: Array<string> = [];
    const kept: Array<Kept> = [];
    const marks: Array<string> = [];
    const count = { startedOver: 0 };
    const session = Layer.succeed(KabukiSession)({
      history: () => SubscriptionRef.changes(history),
      step: () => Effect.die('the drawer reads no Step'),
      look: () => Effect.die('the drawer looks at no Instance'),
      outline: () => SubscriptionRef.changes(tree),
      actions: ({ address }) =>
        Stream.concat(Stream.make(actionsAt(address)), Stream.never),
      mark: ({ address }) =>
        Stream.scoped(
          Stream.fromEffect(
            Effect.acquireRelease(
              Effect.sync(() => void marks.push(`on ${address}`)),
              () => Effect.sync(() => void marks.push(`off ${address}`)),
            ),
          ),
        ).pipe(Stream.flatMap(() => Stream.never)),
      send: (asked) =>
        Effect.sync(() => {
          sent.push(asked);
          return 'handled' as const;
        }),
      world: () => SubscriptionRef.changes(world),
      control: (asked) =>
        Effect.suspend(() => {
          controlled.push(asked);
          return asked.control === 'Break'
            ? Effect.fail(
                new ControlRefused({
                  fake: asked.fake,
                  control: asked.control,
                  reason: 'It is broken already.',
                }),
              )
            : Effect.succeed('done' as const);
        }),
      startOver: () => Effect.sync(() => void count.startedOver++),
      link: () => Stream.never,
      scenes: () => Effect.succeed(fakes.length === 0 ? [] : SCENES),
      play: ({ id }) =>
        Effect.sync(() => {
          played.push(id);
          return reportOf(id);
        }),
    });
    const page = Layer.succeed(Page)({
      keep: (one) => Effect.sync(() => void kept.push(one)),
    });
    const app = yield* Runtime.scoped(Devtools, {
      layer: Layer.merge(session, page),
      input: { ...SHOWN, ...shown },
    });
    yield* settle;
    const { inside, world: fakesOf, scenes } = app.root.children;
    const then = (act: () => unknown) =>
      Effect.andThen(Effect.sync(act), settle);
    return {
      app,
      tree,
      history,
      fakes: world,
      sent,
      controlled,
      played,
      kept,
      marks,
      count,
      inside: () => app.root.children.inside,
      world: () => app.root.children.world,
      scenes: () => app.root.children.scenes,
      panel: (message: Parameters<typeof app.root.send>[0]) =>
        then(() => app.root.send(message)),
      toInside: (message: Parameters<typeof inside.send>[0]) =>
        then(() => inside.send(message)),
      toWorld: (message: Parameters<typeof fakesOf.send>[0]) =>
        then(() => fakesOf.send(message)),
      toScenes: (message: Parameters<typeof scenes.send>[0]) =>
        then(() => scenes.send(message)),
    };
  });
