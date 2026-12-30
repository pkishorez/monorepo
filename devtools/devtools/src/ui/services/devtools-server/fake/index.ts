import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  KabukiSessionSummary,
  SessionKind,
} from '@kestack/devtools-kabuki/devtools';
import { DevtoolsServer, ServerUnreachable } from '../contract/index.js';
import { shopSession } from './session.js';

const State = Schema.Struct({
  answers: Schema.Literals(['answer', 'held', 'down']),
  sessions: Schema.Array(KabukiSessionSummary),
});

type State = typeof State.Type;

const Named = Schema.Struct({
  name: Schema.String.annotate({ examples: ['swift-raven', 'calm-otter'] }),
});

const summary = (
  name: string,
  app: string,
  kind: SessionKind,
  url: string,
  isOnFakes: boolean,
): KabukiSessionSummary => ({
  name,
  app,
  kind,
  isOnFakes,
  environment: kind === 'Page' ? new URL(url).host : 'default',
  url,
  origin: null,
  connectedAt: Date.now(),
  status: 'Connected',
  leftAt: null,
});

const answers = (to: State['answers'], description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, answers: to })),
  );

const down = () =>
  new ServerUnreachable({ message: 'DevTools isn’t running.' });

export const devtoolsServer = Fake.make({
  name: 'devtoolsServer',
  state: State,
  initial: { answers: 'answer', sessions: [] },
  controls: {
    OpenSession: Fake.control(
      State,
      Schema.Struct({
        name: Schema.String,
        app: Schema.String,
        kind: Schema.optionalKey(SessionKind),
        url: Schema.optionalKey(Schema.String),
        isOnFakes: Schema.optionalKey(Schema.Boolean),
      }).annotate({
        description:
          'A Kabuki app opens in a browser, or a program starts, and dials DevTools',
      }),
      (
        {
          name,
          app,
          kind = 'Page',
          url = kind === 'Page' ? 'http://localhost:5173/' : '',
          isOnFakes = false,
        },
        state,
      ) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          sessions: [
            ...now.sessions.filter((one) => one.name !== name),
            summary(name, app, kind, url, isOnFakes),
          ],
        })),
    ),
    LoseSession: Fake.control(
      State,
      Named.annotate({
        description:
          'The socket of a Kabuki app drops, and DevTools waits for it to dial again',
      }),
      ({ name }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          sessions: now.sessions.map((one) =>
            one.name === name && one.status === 'Connected'
              ? { ...one, status: 'Reconnecting' as const, leftAt: Date.now() }
              : one,
          ),
        })),
    ),
    BringBackSession: Fake.control(
      State,
      Named.annotate({
        description: 'A Kabuki app that dropped dials again under its name',
      }),
      ({ name }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          sessions: now.sessions.map((one) =>
            one.name === name
              ? { ...one, status: 'Connected' as const, leftAt: null }
              : one,
          ),
        })),
    ),
    GoneSession: Fake.control(
      State,
      Named.annotate({
        description:
          'A Kabuki app that dropped never dials again, and DevTools forgets it',
      }),
      ({ name }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          sessions: now.sessions.filter((one) => one.name !== name),
        })),
    ),
    HoldAnswers: answers(
      'held',
      'Holds back the list of Kabuki Sessions, until let go',
    ),
    Answer: answers('answer', 'DevTools answers with the Kabuki Sessions'),
    StopAnswering: answers('down', 'DevTools stops running'),
  },
  layer: (state) =>
    Layer.succeed(DevtoolsServer)({
      sessions: SubscriptionRef.changes(state).pipe(
        Stream.filter(({ answers }) => answers !== 'held'),
        Stream.mapEffect(({ answers, sessions }) =>
          answers === 'down' ? Effect.fail(down()) : Effect.succeed(sessions),
        ),
        Stream.changes,
      ),
      session: (name) =>
        Layer.unwrap(
          Effect.map(SubscriptionRef.get(state), ({ sessions }) =>
            shopSession(
              sessions.some((one) => one.name === name && one.isOnFakes),
            ),
          ),
        ),
    }),
});
