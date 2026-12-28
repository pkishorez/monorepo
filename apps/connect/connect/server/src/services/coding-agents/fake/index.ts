import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import {
  AgentKind,
  AgentStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Fake } from '@kestack/kabuki/fake';
import { CodingAgents } from '../contract/index.ts';

const HOME = '/Users/ada';

const HomeState = Schema.Struct({ kind: AgentKind, status: AgentStatus });

const State = Schema.Struct({
  homes: Schema.Record(Schema.String, HomeState),
  held: Schema.Boolean,
});

type State = typeof State.Type;

const CLAUDE_MODELS = [
  {
    id: 'opus',
    name: 'Opus',
    efforts: ['low', 'medium', 'high', 'max'],
    isRecommended: false,
  },
  {
    id: 'sonnet',
    name: 'Sonnet',
    efforts: ['low', 'medium', 'high'],
    isRecommended: true,
  },
  { id: 'haiku', name: 'Haiku', efforts: [], isRecommended: false },
] as const;

const ready = (account: string, plan: string): AgentStatus => ({
  _tag: 'Ready',
  account,
  plan,
  models: CLAUDE_MODELS,
});

const At = { home: Schema.String };

const now =
  (home: string, status: AgentStatus) =>
  (state: State): State => ({
    ...state,
    homes: {
      ...state.homes,
      [home]: { kind: state.homes[home]?.kind ?? 'Claude', status },
    },
  });

const at = (status: AgentStatus, description: string) =>
  Fake.control(
    State,
    Schema.Struct(At).annotate({ description }),
    ({ home }, state) => SubscriptionRef.update(state, now(home, status)),
  );

const holding = (held: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (before) => ({ ...before, held })),
  );

export const codingAgents = Fake.make({
  name: 'codingAgents',
  state: State,
  initial: {
    held: false,
    homes: {
      [`${HOME}/.claude`]: {
        kind: 'Claude',
        status: ready('ada@kestack.dev', 'Max'),
      },
      [`${HOME}/.codex`]: { kind: 'Codex', status: { _tag: 'NotInstalled' } },
      [`${HOME}/.claude-work`]: {
        kind: 'Claude',
        status: ready('ada@work.kestack.dev', 'Team'),
      },
    },
  },
  controls: {
    SignIn: Fake.control(
      State,
      Schema.Struct({
        ...At,
        account: Schema.String,
        plan: Schema.String,
      }).annotate({
        description:
          'Signs in to the agent in a home folder, in a terminal. A new folder becomes a home of Claude.',
      }),
      ({ home, account, plan }, state) =>
        SubscriptionRef.update(state, now(home, ready(account, plan))),
    ),
    SignOut: at(
      { _tag: 'SignedOut' },
      'Signs out of the agent in a home folder, in a terminal.',
    ),
    Uninstall: at(
      { _tag: 'NotInstalled' },
      'Takes the program of the agent in a home folder off the Computer.',
    ),
    Break: at(
      { _tag: 'Failed', why: 'Claude Code did not start' },
      'Makes the agent in a home folder fail when asked how it is.',
    ),
    HoldChecks: holding(true, 'Keeps every check going, until it lets them.'),
    LetChecksEnd: holding(false, 'Ends the checks held, and later ones.'),
  },
  layer: (state) =>
    Layer.succeed(CodingAgents)({
      userHome: HOME,
      homes: { Claude: `${HOME}/.claude`, Codex: `${HOME}/.codex` },
      locate: (home) =>
        Effect.map(SubscriptionRef.get(state), ({ homes }) => {
          const found = homes[home];
          return found === undefined ? null : { kind: found.kind, home };
        }),
      status: ({ home }) =>
        Effect.gen(function* () {
          yield* Fake.until(state, ({ held }) => !held);
          const { homes } = yield* SubscriptionRef.get(state);
          return homes[home]?.status ?? { _tag: 'SignedOut' };
        }),
    }),
});
