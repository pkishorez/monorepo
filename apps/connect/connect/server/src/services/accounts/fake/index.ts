import {
  Clock,
  Deferred,
  Effect,
  Layer,
  Schema,
  SubscriptionRef,
} from 'effect';
import {
  Accounts,
  AccountsFailed,
  CLAUDE,
  NotSignedIn,
} from '@kestack/ai-toolkit/accounts';
import type {
  Account,
  AccountStatus,
  LimitWindow,
  Provider,
} from '@kestack/ai-toolkit/accounts';
import { Fake } from '@kestack/kabuki/fake';
import { modelsFor } from './offered.ts';
import { openAgent } from './open-agent.ts';
import { Part, State } from './state.ts';
import type { SignedIn } from './state.ts';
import { BROKEN } from './why-not.ts';

const HOUR = 3_600_000;

const INSTALL_TAKES = '1 second';

const PROVIDERS: ReadonlyArray<Provider> = [
  { id: CLAUDE, name: 'Claude', signsIn: true, takesKey: false },
  { id: 'openai', name: 'OpenAI', signsIn: true, takesKey: true },
  { id: 'xai', name: 'xAI', signsIn: true, takesKey: true },
  { id: 'opencode-go', name: 'OpenCode Go', signsIn: true, takesKey: true },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    signsIn: true,
    takesKey: false,
  },
  { id: 'google', name: 'Google', signsIn: false, takesKey: true },
  { id: 'deepseek', name: 'DeepSeek', signsIn: false, takesKey: true },
  { id: 'groq', name: 'Groq', signsIn: false, takesKey: true },
  { id: 'mistral', name: 'Mistral', signsIn: false, takesKey: true },
  { id: 'openrouter', name: 'OpenRouter', signsIn: false, takesKey: true },
];

const LINKS: Readonly<Record<string, string>> = {
  claude: 'https://claude.ai/oauth/authorize?code=true',
  openai: 'https://auth.openai.com/codex/device',
  xai: 'https://accounts.x.ai/oauth2/device',
  'github-copilot': 'https://github.com/login/device',
  'opencode-go': 'https://opencode.ai/device',
};

const PLANS: Readonly<Record<string, string>> = {
  claude: 'Max',
  openai: 'Plus',
  xai: 'SuperGrok',
};

const signedIn = (email: string | null, plan: string | null): SignedIn => ({
  email,
  plan,
  left: 85,
  takenAway: [],
  isBroken: false,
});

const statusIn = (
  { accounts, claudeCode }: State,
  { provider, home }: Account,
): AccountStatus => {
  if (provider === CLAUDE && claudeCode !== 'New')
    return claudeCode === 'Missing'
      ? { _tag: 'Missing' }
      : {
          _tag: 'Outdated',
          version: '2.0.14',
          canUpdate: claudeCode === 'Old',
        };
  const found = accounts[home];
  return found === undefined
    ? { _tag: 'SignedOut' }
    : {
        _tag: 'Ready',
        email: found.email,
        plan: found.plan,
        models: modelsFor(provider).filter(
          ({ id }) => !found.takenAway.includes(id),
        ),
      };
};

const windowsFor = (
  provider: string,
  left: number,
  at: number,
): ReadonlyArray<LimitWindow> => {
  const first = { about: null, used: 100 - left };
  const week = { span: 'week', about: null, resetsAt: at + 72 * HOUR } as const;
  switch (provider) {
    case CLAUDE:
      return [
        { ...first, span: 'now', resetsAt: at + 3 * HOUR },
        { ...week, used: 38 },
      ];
    case 'openai':
    case 'xai':
      return [{ ...week, ...first }];
    default:
      return [];
  }
};

const One = {
  account: Schema.String.annotate({
    description:
      'The provider, and a number from the second account on, such as claude-2.',
  }),
};

const changing = (
  state: SubscriptionRef.SubscriptionRef<State>,
  account: string,
  change: (now: SignedIn) => SignedIn | null,
) =>
  SubscriptionRef.update(state, (before) => {
    const { [account]: now = signedIn(null, null), ...others } =
      before.accounts;
    const next = change(now);
    return {
      ...before,
      accounts: next === null ? others : { ...others, [account]: next },
    };
  });

const at = (change: (now: SignedIn) => SignedIn | null, description: string) =>
  Fake.control(
    State,
    Schema.Struct(One).annotate({ description }),
    ({ account }, state) => changing(state, account, change),
  );

const press = (now: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (before) => ({ ...before, ...now })),
  );

export const accounts = Fake.make({
  name: 'accounts',
  state: State,
  initial: {
    answers: [],
    handed: [],
    pictures: 0,
    checksHeld: false,
    startsHeld: false,
    repliesHeld: false,
    asksFirst: false,
    codesRefused: false,
    signInsHeld: false,
    claudeCode: 'New',
    downloads: true,
    accounts: { [CLAUDE]: signedIn('ada@kestack.dev', 'Max') },
  },
  controls: {
    SignIn: Fake.control(
      State,
      Schema.Struct({
        ...One,
        email: Schema.String,
        plan: Schema.String,
      }).annotate({
        title: 'Signs in, on the page of the provider',
        description:
          'Signs in to an account, as the page of its provider does once the User says yes there.',
      }),
      ({ account, email, plan }, state) =>
        changing(state, account, () => signedIn(email, plan)),
    ),
    SignOut: at(
      () => null,
      'Ends the sign-in of an account, as its provider does after a while.',
    ),
    Break: at(
      (now) => ({ ...now, isBroken: true }),
      'Makes an account fail when asked how it is.',
    ),
    Mend: at(
      (now) => ({ ...now, isBroken: false }),
      'Makes an account that fails work again.',
    ),
    TakeModelAway: Fake.control(
      State,
      Schema.Struct({ ...One, model: Schema.String }).annotate({
        description: 'Stops offering one model to an account.',
      }),
      ({ account, model }, state) =>
        changing(state, account, (now) => ({
          ...now,
          takenAway: [...now.takenAway, model],
        })),
    ),
    OfferEveryModel: at(
      (now) => ({ ...now, takenAway: [] }),
      'Offers every model again to an account.',
    ),
    UseUp: at(
      (now) => ({ ...now, left: 0 }),
      'Uses up what an account has, until it starts anew.',
    ),
    TakeClaudeCodeAway: press(
      { claudeCode: 'Missing' },
      'Takes Claude Code off the Computer.',
    ),
    MakeClaudeCodeOld: press(
      { claudeCode: 'Old' },
      'Makes the Claude Code on the Computer too old. It can update itself.',
    ),
    MakeClaudeCodeOldElsewhere: press(
      { claudeCode: 'OldElsewhere' },
      'Makes the Claude Code on the Computer too old, where something else, such as Homebrew, updates it.',
    ),
    StopDownloads: press(
      { downloads: false },
      'Makes installing and updating Claude Code fail.',
    ),
    LetDownloads: press(
      { downloads: true },
      'Lets Claude Code be installed and updated again.',
    ),
    RefuseCodes: press(
      { codesRefused: true },
      'Makes every code and every key given to sign in with wrong.',
    ),
    AcceptCodes: press(
      { codesRefused: false },
      'Accepts the codes and keys given.',
    ),
    HoldSignIns: press(
      { signInsHeld: true },
      'Makes every provider hang before it gives a link to sign in with.',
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
        title: 'Decides what the agent answers next',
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
  layer: (state) => {
    const getClaudeCode = Effect.gen(function* () {
      yield* Effect.sleep(INSTALL_TAKES);
      const { downloads } = yield* SubscriptionRef.get(state);
      if (!downloads)
        return yield* new AccountsFailed({
          why: 'Claude Code could not be downloaded.',
        });
      yield* SubscriptionRef.update(state, (now) => ({
        ...now,
        claudeCode: 'New' as const,
      }));
    });
    return Layer.succeed(Accounts)({
      providers: Effect.succeed(PROVIDERS),
      place: (provider, taken) =>
        Effect.sync(() => {
          const homes = taken.map(({ home }) => home);
          const free = (at: number): string => {
            const home = at === 1 ? provider : `${provider}-${at}`;
            return homes.includes(home) ? free(at + 1) : home;
          };
          return { provider, home: free(1) };
        }),
      status: (account) =>
        Effect.gen(function* () {
          const now = yield* Fake.until(state, ({ checksHeld }) => !checksHeld);
          if (now.accounts[account.home]?.isBroken === true)
            return yield* new AccountsFailed({ why: BROKEN });
          return statusIn(now, account);
        }),
      limits: ({ provider, home }) =>
        Effect.gen(function* () {
          const { accounts } = yield* SubscriptionRef.get(state);
          const now = yield* Clock.currentTimeMillis;
          const left = accounts[home]?.left;
          const windows =
            left === undefined ? [] : windowsFor(provider, left, now);
          return windows.length === 0 ? null : { windows, extra: null };
        }),
      signIn: ({ provider, home }) =>
        Effect.gen(function* () {
          yield* Fake.until(state, ({ signInsHeld }) => !signInsHeld);
          const refused = yield* Deferred.make<never, NotSignedIn>();
          const wantsCode = provider === CLAUDE;
          return {
            link: LINKS[provider] ?? `https://${provider}.kestack.dev`,
            code: wantsCode ? null : 'ABCD-12345',
            wantsCode,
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
                  : changing(state, home, () =>
                      signedIn('ada@kestack.dev', PLANS[provider] ?? null),
                    ),
              ),
            ended: Effect.raceFirst(
              Deferred.await(refused),
              Effect.asVoid(
                Fake.until(state, ({ accounts }) => home in accounts),
              ),
            ),
          };
        }),
      useKey: ({ home }) =>
        Effect.gen(function* () {
          const { codesRefused } = yield* SubscriptionRef.get(state);
          if (codesRefused)
            return yield* new NotSignedIn({
              why: 'That key was not accepted. Check it and try again.',
            });
          yield* changing(state, home, () => signedIn(null, null));
        }),
      signOut: ({ provider, home }) =>
        provider === CLAUDE && home === CLAUDE
          ? Effect.void
          : changing(state, home, () => null),
      open: (account) => openAgent(state, account),
      installClaude: getClaudeCode,
      updateClaude: getClaudeCode,
      keepClaudeUpdated: Effect.succeed(false),
    });
  },
});
