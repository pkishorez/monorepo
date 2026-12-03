import { Antigravity } from '@kestack/ai-toolkit/harness/antigravity';
import { type About, Claude } from '@kestack/ai-toolkit/harness/claude';
import { Codex } from '@kestack/ai-toolkit/harness/codex';
import { Effect } from 'effect';
import {
  type Found,
  type Harness,
  MODELS,
  type Model,
} from '../../../../plugin.ts';
import { Disk } from '../../disk/contract/index.ts';
import type { Edges } from './edges.ts';
import { Harnesses } from '../contract/index.ts';

export interface Detected {
  readonly found: Found;
  readonly models: ReadonlyArray<Model>;
}

export const HINTS: Readonly<
  Record<Harness, { readonly install: string; readonly signIn: string }>
> = {
  claude: {
    install: 'Install Claude Code from https://claude.com/claude-code',
    signIn: 'claude auth login',
  },
  codex: {
    install: 'npm install -g @openai/codex',
    signIn: 'codex login',
  },
  antigravity: {
    install: 'Install the Antigravity CLI so that agy is on the PATH',
    signIn: 'agy',
  },
};

const ASK_WITHIN = '30 seconds';

export const CHECKING: Found = { _tag: 'Checking' };

const ready = (version: string | null): Found => ({ _tag: 'Ready', version });

const signedOut = (harness: Harness): Found => ({
  _tag: 'SignedOut',
  signIn: HINTS[harness].signIn,
});

const isSignedIn = ({ account }: About) =>
  account.email !== null ||
  account.apiKey !== null ||
  account.plan !== null ||
  (account.provider !== null && account.provider !== 'firstParty');

const withAutoMode = (about: About): ReadonlyArray<Model> =>
  MODELS.claude.map((model) => ({
    ...model,
    autoMode:
      about.models.find(({ id }) => id === model.id)?.autoMode ??
      model.autoMode,
  }));

const askClaude = Effect.gen(function* () {
  const about = yield* (yield* Claude).about();
  return {
    found: isSignedIn(about) ? ready(about.version) : signedOut('claude'),
    models: withAutoMode(about),
  };
});

const askCodex = Effect.gen(function* () {
  const { account, requiresOpenaiAuth } = yield* (yield* Codex).account();
  return {
    found:
      account !== null || !requiresOpenaiAuth
        ? ready(null)
        : signedOut('codex'),
    models: MODELS.codex,
  };
});

const askAntigravity = Effect.gen(function* () {
  const { agentInfo } = yield* (yield* Antigravity).initialize();
  return {
    found: ready(agentInfo?.version ?? null),
    models: MODELS.antigravity,
  };
});

const ASK: Readonly<
  Record<Harness, Effect.Effect<Detected, { readonly message: string }, Edges>>
> = {
  claude: askClaude,
  codex: askCodex,
  antigravity: askAntigravity,
};

const failed = (harness: Harness, why: string): Detected => ({
  found: { _tag: 'Failed', why },
  models: MODELS[harness],
});

export const detect = (
  harness: Harness,
): Effect.Effect<Detected, never, Edges> =>
  Effect.gen(function* () {
    const path = yield* (yield* Disk).find(Harnesses.COMMANDS[harness]);
    if (path === null)
      return {
        found: { _tag: 'Missing', install: HINTS[harness].install },
        models: MODELS[harness],
      };
    return yield* ASK[harness].pipe(
      Effect.timeoutOrElse({
        duration: ASK_WITHIN,
        orElse: () =>
          Effect.succeed(
            failed(harness, `It did not answer within ${ASK_WITHIN}`),
          ),
      }),
      Effect.catch((error) => Effect.succeed(failed(harness, error.message))),
    );
  });
