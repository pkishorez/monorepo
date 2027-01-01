import { Effect, Layer, Queue, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  FlowRefused,
  Link,
} from '../../../server/rpc/session/contract/index.ts';
import type {
  Action,
  Branch,
  FakeNow,
  FlowReport,
  ListedFlows,
  Looked,
} from '../../../server/rpc/session/contract/index.ts';
import { DEVTOOLS_PATH } from '../../../server/rpc/contract/index.ts';
import { KabukiSession } from '../contract/index.ts';

const App = Schema.Struct({
  broken: Schema.Record(Schema.String, Schema.String),
  link: Link,
  stepsLet: Schema.Number,
  isStill: Schema.Boolean,
  hasSound: Schema.Boolean,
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

const NOTES = 'Notes (Notes)';

const WRITING = 'Writing (Note)';

const DRAFT = 'a draft';

const FLOWS: ListedFlows = {
  flows: [
    {
      id: 'notes',
      kind: 'group',
      name: 'Notes',
      depth: 0,
      parent: null,
      story: [],
    },
    {
      id: 'notes/keeps-one',
      kind: 'flow',
      name: 'Keeps a note',
      depth: 1,
      parent: 'notes',
      story: ['opens', 'notes/writes', 'writing/saves'],
    },
    {
      id: 'notes/loses-one',
      kind: 'flow',
      name: 'Loses a note',
      depth: 1,
      parent: 'notes',
      story: ['opens', 'notes/writes', 'writing/throws-it-away'],
    },
    {
      id: 'notes/the-page',
      kind: 'states',
      name: 'The page',
      depth: 1,
      parent: 'notes',
      story: ['opens', 'notes/writes', 'writing/saves'],
      states: [
        { id: 'empty', name: 'Empty', about: null, step: 0 },
        { id: 'written', name: 'Written', about: 'Not saved yet', step: 1 },
        { id: 'saved', name: 'Saved', about: null, step: 2 },
      ],
      of: [{ by: 'role', value: 'article' }],
    },
  ],
  openings: [
    {
      id: 'opens',
      name: 'Opens the notes',
      starts: 'two notes',
      at: NOTES,
      gives: [],
      do: [],
    },
  ],
  steps: [
    {
      id: 'notes/writes',
      name: 'Writes a note',
      about: 'The disk is slow',
      from: NOTES,
      to: WRITING,
      needs: [],
      gives: [DRAFT],
      ends: [],
      unless: [],
      do: ['Taps “New”', 'Waits for “Saved”'],
    },
    {
      id: 'writing/saves',
      name: 'Saves it',
      about: null,
      from: WRITING,
      to: NOTES,
      needs: [],
      gives: [],
      ends: [DRAFT],
      unless: [],
      do: ['Taps “Save”'],
    },
    {
      id: 'writing/throws-it-away',
      name: 'Throws it away',
      about: null,
      from: WRITING,
      to: NOTES,
      needs: [],
      gives: [],
      ends: [DRAFT],
      unless: [],
      do: ['Taps “Delete”'],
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
    broken: {},
    link: named('notes'),
    stepsLet: 0,
    isStill: false,
    hasSound: false,
  },
  controls: {
    Stepped: Fake.control(
      App,
      Schema.Struct({}).annotate({
        description: 'The flow that plays goes on to its next step',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (app) => ({
          ...app,
          stepsLet: app.stepsLet + 1,
        })),
    ),
    Broke: Fake.control(
      App,
      Schema.Struct({ id: Schema.String, reason: Schema.String }).annotate({
        description: 'A step of the app’s flows stops from now on, saying why',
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
      flows: () => Effect.succeed(FLOWS),
      playFlow: ({ story, speed, from = 0, stops = [] }) =>
        Stream.callback((queue) =>
          Queue.into(
            Effect.gen(function* () {
              const known = [...FLOWS.openings, ...FLOWS.steps];
              if (!story.every((id) => known.some((one) => one.id === id)))
                return yield* new FlowRefused({ reason: 'No such step' });
              yield* SubscriptionRef.update(state, (app) => ({
                ...app,
                stepsLet: from,
                isStill: false,
              }));
              const stand = (step: number) =>
                Effect.gen(function* () {
                  if (!stops.includes(step)) return;
                  yield* SubscriptionRef.update(state, (app) => ({
                    ...app,
                    isStill: true,
                  }));
                  yield* Queue.offer(queue, {
                    _tag: 'At',
                    at: { step, act: null, at: step, isStill: true },
                  });
                  yield* Fake.until(state, ({ isStill }) => !isStill);
                });
              const { broken } = yield* SubscriptionRef.get(state);
              const report = reported(story, broken);
              const last = report.failure?.step ?? story.length - 1;
              yield* stand(from - 1);
              for (let step = from; step <= last; step++) {
                yield* Queue.offer(queue, {
                  _tag: 'At',
                  at: { step, act: null, at: step },
                });
                if (speed !== 'instant' && stops.length === 0)
                  yield* Fake.until(state, ({ stepsLet }) => stepsLet > step);
                if (step !== report.failure?.step) yield* stand(step);
              }
              yield* Queue.offer(queue, { _tag: 'Ended', report });
            }),
            queue,
          ),
        ),
      setFlowSpeed: ({ speed }) =>
        SubscriptionRef.update(state, (app) => ({
          ...app,
          isStill: app.isStill && speed === 0,
        })),
      flowSound: () =>
        Effect.map(SubscriptionRef.get(state), ({ hasSound }) => hasSound),
      setFlowSound: ({ isOn }) =>
        SubscriptionRef.update(state, (app) => ({ ...app, hasSound: isOn })),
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
