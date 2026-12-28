import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import type { AgentStatus } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Fake } from '@kestack/kabuki/fake';
import { CodingAgents } from '../contract/index.ts';
import { pretendAgent } from './pretend.ts';
import { State } from './state.ts';

const HOME = '/Users/ada';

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

const press = (now: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (before) => ({ ...before, ...now })),
  );

export const codingAgents = Fake.make({
  name: 'codingAgents',
  state: State,
  initial: {
    checksHeld: false,
    startsHeld: false,
    repliesHeld: false,
    asksFirst: false,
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
    HoldChecks: press(
      { checksHeld: true },
      'Keeps every check going, until it lets them.',
    ),
    LetChecksEnd: press(
      { checksHeld: false },
      'Ends the checks held, and later ones.',
    ),
    HoldStarts: press(
      { startsHeld: true },
      'Makes every agent hang when it starts on a prompt.',
    ),
    LetStartsGo: press({ startsHeld: false }, 'Starts the agents held.'),
    HoldReplies: press(
      { repliesHeld: true },
      'Makes every agent stop halfway through its reply.',
    ),
    LetRepliesGo: press({ repliesHeld: false }, 'Finishes the replies held.'),
    AskFirst: press(
      { asksFirst: true },
      'Makes the agent ask the User a question before its next reply.',
    ),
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
          yield* Fake.until(state, ({ checksHeld }) => !checksHeld);
          const { homes } = yield* SubscriptionRef.get(state);
          return homes[home]?.status ?? { _tag: 'SignedOut' };
        }),
      open: ({ home }) => pretendAgent(state, home),
    }),
});
