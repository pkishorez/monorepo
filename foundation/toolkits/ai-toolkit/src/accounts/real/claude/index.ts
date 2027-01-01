import { realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { Effect } from 'effect';
import type { Scope } from 'effect';
import { makeAgent } from '../../../agent/index.ts';
import type { AgentService } from '../../../agent/index.ts';
import { makeClaude } from '../../../harness/claude/real/index.ts';
import { AccountsFailed, CLAUDE } from '../../contract/index.ts';
import type {
  Account,
  AccountStatus,
  PlanLimits,
} from '../../contract/index.ts';
import { freeHome } from '../shared/index.ts';
import { limitsIn } from './limits.ts';
import { aboutClaude, install, programIn, run } from './program.ts';
import { signInWith } from './sign-in.ts';
import type { Claude } from './sign-in.ts';

const real = (folder: string) => {
  try {
    return realpathSync(folder);
  } catch {
    return folder;
  }
};

const NOT_HERE = new AccountsFailed({ why: 'Claude Code is not installed.' });

const failed = ({ message }: { readonly message: string }) =>
  new AccountsFailed({ why: message });

export const makeClaudeAccounts = ({
  folder,
  path: pathKnown,
}: {
  readonly folder: string;
  readonly path: Effect.Effect<string>;
}) => {
  const usual = real(join(homedir(), '.claude'));
  const ownHome = freeHome(join(folder, 'claude'), 1);

  const path = Effect.map(pathKnown, (known) =>
    [known, join(homedir(), '.local', 'bin')].join(delimiter),
  );

  const envFor = (home: string) =>
    Effect.map(path, (PATH) => ({
      PATH,
      CLAUDE_CONFIG_DIR: home === usual ? undefined : home,
    }));

  const claudeFor = (home: string): Effect.Effect<Claude> =>
    Effect.map(envFor(home), (env) => ({
      program: programIn(env.PATH) ?? 'claude',
      env: { ...process.env, ...env },
    }));

  const harnessFor = (home: string) =>
    Effect.flatMap(path, (PATH) =>
      makeClaude({
        env: { PATH, CLAUDE_CONFIG_DIR: undefined },
        ...(home === usual ? {} : { home }),
      }),
    );

  const open = (
    home: string,
  ): Effect.Effect<AgentService, never, Scope.Scope> =>
    Effect.flatMap(harnessFor(home), makeAgent);

  const found = Effect.flatMap(path, aboutClaude);

  const update = Effect.gen(function* () {
    const about = yield* found;
    if (about === undefined) return yield* NOT_HERE;
    yield* run(about.program, ['update'], yield* path);
  });

  return {
    place: (taken: ReadonlyArray<Account>): Effect.Effect<Account> =>
      Effect.sync(() => {
        const homes = taken.map(({ home }) => home);
        return {
          provider: CLAUDE,
          home: homes.includes(usual) ? ownHome(homes) : usual,
        };
      }),
    open,
    status: (home: string): Effect.Effect<AccountStatus, AccountsFailed> =>
      Effect.gen(function* () {
        const about = yield* found;
        if (about === undefined) return { _tag: 'Missing' } as const;
        const { version, isOld, updatesItself: canUpdate } = about;
        if (isOld && version !== null)
          return { _tag: 'Outdated', version, canUpdate } as const;
        const status = yield* (yield* open(home)).status;
        if (!status.installed) return { _tag: 'Missing' } as const;
        if (status.signedIn === false) return { _tag: 'SignedOut' } as const;
        return {
          _tag: 'Ready',
          email: status.account ?? null,
          plan: status.plan ?? null,
          models: status.models,
        } as const;
      }).pipe(
        Effect.scoped,
        Effect.catchTag('Failed', (error) => Effect.fail(failed(error))),
      ),
    limits: (home: string): Effect.Effect<PlanLimits | null, AccountsFailed> =>
      harnessFor(home).pipe(
        Effect.flatMap((claude) => claude.limits()),
        Effect.map(limitsIn),
        Effect.scoped,
        Effect.mapError(failed),
      ),
    signIn: (home: string) => Effect.flatMap(claudeFor(home), signInWith),
    signOut: (home: string): Effect.Effect<void, AccountsFailed> =>
      home.startsWith(join(folder, 'claude-'))
        ? Effect.flatMap(claudeFor(home), ({ program, env }) =>
            run(program, ['auth', 'logout'], env.PATH ?? '', env),
          )
        : Effect.void,
    install: Effect.flatMap(path, install),
    update,
    keepUpdated: Effect.gen(function* () {
      const about = yield* found;
      if (about?.updatesAlone !== true) return false;
      yield* update;
      return (yield* found)?.version !== about.version;
    }).pipe(Effect.orElseSucceed(() => false)),
  };
};
