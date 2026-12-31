import { Effect, Layer, Queue, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  FlowRefused,
  Link,
  ListedScene,
  MoveRefused,
  SceneRefused,
} from '../../../server/rpc/session/contract/index.ts';
import type {
  Action,
  Branch,
  FakeNow,
  FlowReport,
  ListedFlows,
  Looked,
  PossibleMove,
} from '../../../server/rpc/session/contract/index.ts';
import { DEVTOOLS_PATH } from '../../../server/rpc/contract/index.ts';
import { KabukiSession } from '../contract/index.ts';

const App = Schema.Struct({
  hasFlows: Schema.Boolean,
  scenes: Schema.Array(ListedScene),
  broken: Schema.Record(Schema.String, Schema.String),
  link: Link,
  isSaving: Schema.Boolean,
  stepsLet: Schema.Number,
  stuck: Schema.NullOr(Schema.String),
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

const movesWhile = (isSaving: boolean): ReadonlyArray<PossibleMove> =>
  isSaving
    ? [
        {
          id: 'Note/it-is-kept',
          name: 'It is kept',
          about: 'The disk has room for the note',
          actor: 'Note',
          path: NOTE.address,
          steps: [
            { label: 'clock: Keep', isGap: false },
            { label: 'wait 1s', isGap: true, seconds: 1 },
            {
              label: 'click button "Done"',
              isGap: false,
              isOnScreen: true,
            },
          ],
        },
        {
          id: 'Note/there-is-no-room',
          name: 'There is no room',
          about: null,
          actor: 'Note',
          path: NOTE.address,
          steps: [{ label: 'clock: Refuse', isGap: false }],
        },
      ]
    : [];

const NOTES = 'Notes (Notes)';

const WRITING = 'Writing (Note)';

const DRAFT = 'a draft';

const FLOWS: ListedFlows = {
  flows: [
    {
      id: 'notes',
      kind: 'group',
      name: 'Notes',
      about: 'Writing notes, and losing them',
      depth: 0,
      parent: null,
      story: [],
    },
    {
      id: 'notes/keeps-one',
      kind: 'flow',
      name: 'Keeps a note',
      about: null,
      depth: 1,
      parent: 'notes',
      story: ['opens', 'notes/writes', 'writing/saves'],
    },
    {
      id: 'notes/loses-one',
      kind: 'flow',
      name: 'Loses a note',
      about: null,
      depth: 1,
      parent: 'notes',
      story: ['opens', 'notes/writes', 'writing/throws-it-away'],
    },
  ],
  openings: [
    { id: 'opens', name: 'Opens the notes', at: NOTES, gives: [], do: [] },
  ],
  steps: [
    {
      id: 'notes/writes',
      name: 'Writes a note',
      from: NOTES,
      to: WRITING,
      needs: [],
      gives: [DRAFT],
      ends: [],
      unless: [],
      do: [
        { label: 'Taps “New”', by: 'person' },
        { label: 'Stays 2 s', by: 'time', seconds: 2 },
      ],
    },
    {
      id: 'writing/saves',
      name: 'Saves it',
      from: WRITING,
      to: NOTES,
      needs: [],
      gives: [],
      ends: [DRAFT],
      unless: [],
      do: [{ label: 'Taps “Save”', by: 'person' }],
    },
    {
      id: 'writing/throws-it-away',
      name: 'Throws it away',
      from: WRITING,
      to: NOTES,
      needs: [],
      gives: [],
      ends: [DRAFT],
      unless: [],
      do: [{ label: 'Taps “Delete”', by: 'person' }],
    },
  ],
};

const reported = (
  story: ReadonlyArray<string>,
  broken: Readonly<Record<string, string>>,
): FlowReport => {
  const at = story.findIndex((id) => broken[id] !== undefined);
  return {
    ok: at === -1,
    steps: story.map((id, index) => ({
      id,
      name: id,
      ok: at === -1 || index < at,
      from: at === -1 || index <= at ? index : null,
      to: at === -1 || index <= at ? index + 1 : null,
    })),
    failure:
      at === -1 ? null : { step: at, act: null, reason: broken[story[at]!]! },
  };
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
    hasFlows: false,
    scenes: [
      listed('opens', 'Opens the notes', null, 'Notes'),
      listed('opens/writes-one', 'writes one', 'opens', 'Notes'),
    ],
    broken: {},
    link: named('notes'),
    isSaving: false,
    stepsLet: 0,
    stuck: null,
  },
  controls: {
    Saves: Fake.control(
      App,
      Schema.Struct({}).annotate({
        description:
          'The app saves a note: it may be kept, or there may be no room',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (app) => ({ ...app, isSaving: true })),
    ),
    Stepped: Fake.control(
      App,
      Schema.Struct({}).annotate({
        description: 'The Move that plays goes on to its next step',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (app) => ({
          ...app,
          stepsLet: app.stepsLet + 1,
        })),
    ),
    Stuck: Fake.control(
      App,
      Schema.Struct({ reason: Schema.String }).annotate({
        description: 'The step a Move is at cannot be taken, saying why',
      }),
      ({ reason }, state) =>
        SubscriptionRef.update(state, (app) => ({ ...app, stuck: reason })),
    ),
    HasFlows: Fake.control(
      App,
      Schema.Struct({}).annotate({
        description: 'The app is one that has flows, on top of its Scenes',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (app) => ({ ...app, hasFlows: true })),
    ),
    Broke: Fake.control(
      App,
      Schema.Struct({ id: Schema.String, reason: Schema.String }).annotate({
        description:
          'One of the app’s Scenes, or one step of its flows, stops from now on, saying why',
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
      moves: () =>
        Stream.map(SubscriptionRef.changes(state), ({ isSaving }) =>
          movesWhile(isSaving),
        ),
      move: ({ id, speed }) =>
        Stream.callback((queue) =>
          Queue.into(
            Effect.gen(function* () {
              const { isSaving } = yield* SubscriptionRef.get(state);
              const move = movesWhile(isSaving).find((one) => one.id === id);
              if (!move)
                return yield* new MoveRefused({
                  id,
                  at: null,
                  reason: 'It cannot happen now',
                });
              yield* SubscriptionRef.update(state, (app) => ({
                ...app,
                stepsLet: 0,
                stuck: null,
              }));
              for (const [at, { label }] of move.steps.entries()) {
                yield* Queue.offer(queue, {
                  at,
                  total: move.steps.length,
                  label,
                });
                if (speed === 0) continue;
                const { stuck } = yield* SubscriptionRef.changes(state).pipe(
                  Stream.filter(
                    ({ stepsLet, stuck }) => stuck !== null || stepsLet > at,
                  ),
                  Stream.runHead,
                  Effect.flatMap(Effect.fromOption),
                  Effect.orDie,
                );
                if (stuck !== null)
                  return yield* new MoveRefused({
                    id,
                    at,
                    reason: `${label}: ${stuck}`,
                  });
              }
              yield* SubscriptionRef.update(state, (app) => ({
                ...app,
                isSaving: false,
              }));
            }),
            queue,
          ),
        ),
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
      flows: () =>
        Effect.map(SubscriptionRef.get(state), ({ hasFlows }) =>
          hasFlows ? FLOWS : { flows: [], openings: [], steps: [] },
        ),
      playFlow: ({ story, speed }) =>
        Stream.callback((queue) =>
          Queue.into(
            Effect.gen(function* () {
              const known = [...FLOWS.openings, ...FLOWS.steps];
              if (!story.every((id) => known.some((one) => one.id === id)))
                return yield* new FlowRefused({ reason: 'No such step' });
              yield* SubscriptionRef.update(state, (app) => ({
                ...app,
                stepsLet: 0,
              }));
              const { broken } = yield* SubscriptionRef.get(state);
              const report = reported(story, broken);
              const last = report.failure?.step ?? story.length - 1;
              for (const step of story.slice(0, last + 1).keys()) {
                yield* Queue.offer(queue, {
                  _tag: 'At',
                  at: { step, act: null, at: step },
                });
                if (speed !== 'instant')
                  yield* Fake.until(state, ({ stepsLet }) => stepsLet > step);
              }
              yield* Queue.offer(queue, { _tag: 'Ended', report });
            }),
            queue,
          ),
        ),
      setFlowSpeed: () => Effect.void,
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
