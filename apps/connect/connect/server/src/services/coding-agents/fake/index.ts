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
import { openAgent } from './open-agent.ts';
import { Part, State } from './state.ts';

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

type Ready = Extract<AgentStatus, { readonly _tag: 'Ready' }>;

const MODELS: Readonly<Record<AgentKind, Ready['models']>> = {
  Claude: [
    {
      id: 'opus',
      name: 'Opus',
      efforts: ['low', 'medium', 'high', 'max'],
      speeds: [{ id: 'fast', name: 'Fast' }],
      isRecommended: false,
    },
    {
      id: 'sonnet',
      name: 'Sonnet',
      efforts: ['low', 'medium', 'high'],
      speeds: [],
      isRecommended: true,
    },
    {
      id: 'haiku',
      name: 'Haiku',
      efforts: [],
      speeds: [],
      isRecommended: false,
    },
  ],
  Codex: [
    {
      id: 'gpt',
      name: 'GPT',
      efforts: ['low', 'medium', 'high', 'xhigh'],
      speeds: [{ id: 'priority', name: 'Fast' }],
      isRecommended: true,
    },
    {
      id: 'gpt-mini',
      name: 'GPT Mini',
      efforts: ['low', 'medium'],
      speeds: [],
      isRecommended: false,
    },
  ],
  Antigravity: [
    {
      id: 'gemini-pro',
      name: 'Gemini Pro',
      efforts: [],
      speeds: [],
      isRecommended: true,
    },
    {
      id: 'gemini-flash',
      name: 'Gemini Flash',
      efforts: [],
      speeds: [],
      isRecommended: false,
    },
  ],
};

const ready = (kind: AgentKind, account: string, plan: string): Ready => ({
  _tag: 'Ready',
  account,
  plan,
  models: MODELS[kind],
});

const offering = (
  state: State,
  home: string,
  models: (offered: Ready['models'], kind: AgentKind) => Ready['models'],
): State => {
  const found = state.homes[home];
  if (found?.status._tag !== 'Ready') return state;
  const { status, kind } = found;
  return {
    ...state,
    homes: {
      ...state.homes,
      [home]: {
        ...found,
        status: { ...status, models: models(status.models, kind) },
      },
    },
  };
};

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
    answers: [],
    handed: [],
    checksHeld: false,
    startsHeld: false,
    repliesHeld: false,
    asksFirst: false,
    codesRefused: false,
    signInsHeld: false,
    homes: {
      [HOMES.Claude]: {
        kind: 'Claude',
        status: ready('Claude', 'ada@kestack.dev', 'Max'),
        left: 85,
      },
      [HOMES.Codex]: {
        kind: 'Codex',
        status: { _tag: 'NotInstalled' },
        left: 100,
      },
      [`${HOME}/.claude-work`]: {
        kind: 'Claude',
        status: ready('Claude', 'ada@work.kestack.dev', 'Team'),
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
        SubscriptionRef.update(state, (before) =>
          now(
            home,
            ready(before.homes[home]?.kind ?? 'Claude', account, plan),
          )(before),
        ),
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
    TakeModelAway: Fake.control(
      State,
      Schema.Struct({ ...At, model: Schema.String }).annotate({
        description:
          'Stops offering one model to the account of a home folder.',
      }),
      ({ home, model }, state) =>
        SubscriptionRef.update(state, (before) =>
          offering(before, home, (offered) =>
            offered.filter(({ id }) => id !== model),
          ),
        ),
    ),
    OfferEveryModel: Fake.control(
      State,
      Schema.Struct(At).annotate({
        description:
          'Offers every model again to the account of a home folder.',
      }),
      ({ home }, state) =>
        SubscriptionRef.update(state, (before) =>
          offering(before, home, (_, kind) => MODELS[kind]),
        ),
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
    Answer: Fake.control(
      State,
      Schema.Struct({ parts: Schema.Array(Part) }).annotate({
        description:
          'Says how the next prompt without an answer is answered: what the agent says, thinks, runs, uses, asks or fails with, and how long each takes.',
      }),
      ({ parts }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          answers: [...now.answers, parts],
        })),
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
          const signedIn = ready(kind, 'ada@kestack.dev', 'Pro');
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
      open: (agentHome) => openAgent(state, agentHome),
    }),
});
