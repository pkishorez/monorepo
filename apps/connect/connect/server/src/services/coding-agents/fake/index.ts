import {
  Clock,
  Deferred,
  Effect,
  Layer,
  Schema,
  SubscriptionRef,
} from 'effect';
import type {
  AgentKind,
  AgentStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Fake } from '@kestack/kabuki/fake';
import { CodingAgents, NotSignedIn } from '../contract/index.ts';
import { pretendAgent } from './pretend.ts';
import { State } from './state.ts';

const HOME = '/Users/ada';

const HOMES = {
  Claude: `${HOME}/.claude`,
  Codex: `${HOME}/.codex`,
  Antigravity: `${HOME}/.gemini`,
};

const HOUR = 3_600_000;

const LINKS: Readonly<Record<AgentKind, string>> = {
  Claude: 'https://claude.ai/oauth/authorize?code=true',
  Codex: 'https://auth.openai.com/codex/device',
  Antigravity: 'https://accounts.google.com/o/oauth2/auth',
};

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
      [home]: {
        kind: state.homes[home]?.kind ?? 'Claude',
        left: state.homes[home]?.left ?? 100,
        status,
      },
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
    codesRefused: false,
    signInsHeld: false,
    homes: {
      [HOMES.Claude]: {
        kind: 'Claude',
        status: ready('ada@kestack.dev', 'Max'),
        left: 85,
      },
      [HOMES.Codex]: {
        kind: 'Codex',
        status: { _tag: 'NotInstalled' },
        left: 100,
      },
      [`${HOME}/.claude-work`]: {
        kind: 'Claude',
        status: ready('ada@work.kestack.dev', 'Team'),
        left: 60,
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
    UseUp: Fake.control(
      State,
      Schema.Struct(At).annotate({
        description:
          'Uses up what the account of a home folder has, for three hours.',
      }),
      ({ home }, state) =>
        SubscriptionRef.update(state, (before) => {
          const found = before.homes[home];
          return found === undefined
            ? before
            : {
                ...before,
                homes: { ...before.homes, [home]: { ...found, left: 0 } },
              };
        }),
    ),
    RefuseCodes: press(
      { codesRefused: true },
      'Makes every code given to sign in to an agent wrong.',
    ),
    AcceptCodes: press({ codesRefused: false }, 'Accepts the codes given.'),
    HoldSignIns: press(
      { signInsHeld: true },
      'Makes every agent hang before it gives a link to sign in with.',
    ),
    LetSignInsStart: press({ signInsHeld: false }, 'Gives the links held.'),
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
      homes: HOMES,
      locate: (home) =>
        Effect.map(SubscriptionRef.get(state), ({ homes }) => {
          const found = homes[home];
          return found === undefined ? null : { kind: found.kind, home };
        }),
      makeHome: (kind) =>
        SubscriptionRef.modify(state, (before) => {
          const home = `${HOMES[kind]}-${Object.keys(before.homes).length}`;
          const made = {
            kind,
            status: { _tag: 'SignedOut' },
            left: 100,
          } as const;
          return [
            { kind, home },
            { ...before, homes: { ...before.homes, [home]: made } },
          ];
        }),
      status: ({ home }) =>
        Effect.gen(function* () {
          yield* Fake.until(state, ({ checksHeld }) => !checksHeld);
          const { homes } = yield* SubscriptionRef.get(state);
          return homes[home]?.status ?? { _tag: 'SignedOut' };
        }),
      usage: ({ home }) =>
        Effect.gen(function* () {
          const { homes } = yield* SubscriptionRef.get(state);
          const { status, left = 0 } = homes[home] ?? {};
          if (status?._tag !== 'Ready') return null;
          const at = yield* Clock.currentTimeMillis;
          return {
            windows: [
              { span: 'now', about: null, left, fullAt: at + 3 * HOUR },
              { span: 'week', about: null, left: 62, fullAt: at + 72 * HOUR },
            ],
            extra: null,
          };
        }),
      signIn: ({ kind, home }) =>
        Effect.gen(function* () {
          yield* Fake.until(state, ({ signInsHeld }) => !signInsHeld);
          const refused = yield* Deferred.make<never, NotSignedIn>();
          const signedIn = ready('ada@kestack.dev', 'Pro');
          return {
            link: LINKS[kind],
            code: kind === 'Codex' ? 'ABCD-12345' : null,
            wantsCode: kind !== 'Codex',
            giveCode: () =>
              Effect.flatMap(SubscriptionRef.get(state), ({ codesRefused }) =>
                codesRefused
                  ? Effect.asVoid(
                      Deferred.fail(
                        refused,
                        new NotSignedIn({
                          why: 'That code was not accepted. Try again.',
                        }),
                      ),
                    )
                  : SubscriptionRef.update(state, now(home, signedIn)),
              ),
            ended: Effect.raceFirst(
              Deferred.await(refused),
              Effect.asVoid(
                Fake.until(
                  state,
                  ({ homes }) => homes[home]?.status._tag === 'Ready',
                ),
              ),
            ),
          };
        }),
      open: ({ home }) => pretendAgent(state, home),
    }),
});
