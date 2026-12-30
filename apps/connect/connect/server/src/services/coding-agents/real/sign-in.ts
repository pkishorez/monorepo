import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { stripVTControlCharacters } from 'node:util';
import { Deferred, Effect } from 'effect';
import type { Scope } from 'effect';
import { NotSignedIn } from '../contract/index.ts';
import type { AgentHome, SigningIn } from '../contract/index.ts';
import { programIn } from './open-agent.ts';
import type { Place } from './open-agent.ts';

const PATIENCE = '15 minutes';
const LINK_PATIENCE = '30 seconds';
const NO_BROWSER = '/usr/bin/true';

const LINK = /https:\/\/\S+(?=\s)/;
const CODE = /\b[A-Z0-9]{4}-[A-Z0-9]{4,6}(?=\s)/;

interface Program {
  readonly name: string;
  readonly args: ReadonlyArray<string>;
  readonly homeIn: string | null;
  readonly wantsCode: boolean;
}

const PROGRAMS: Readonly<Record<AgentHome['kind'], Program>> = {
  Claude: {
    name: 'claude',
    args: ['auth', 'login'],
    homeIn: 'CLAUDE_CONFIG_DIR',
    wantsCode: true,
  },
  Codex: {
    name: 'codex',
    args: ['login', '--device-auth'],
    homeIn: 'CODEX_HOME',
    wantsCode: false,
  },
  Antigravity: {
    name: 'agy',
    args: ['login', '--no-browser'],
    homeIn: null,
    wantsCode: true,
  },
};

export const shownIn = (said: string, wantsCode: boolean) => {
  const plain = stripVTControlCharacters(said);
  const link = LINK.exec(plain)?.[0];
  const code = wantsCode ? null : CODE.exec(plain)?.[0];
  return link === undefined || code === undefined ? null : { link, code };
};

const notSignedIn = (why: string) => new NotSignedIn({ why });

export const signInAt = (
  { kind, home }: AgentHome,
  { path, usualHome }: Place,
): Effect.Effect<SigningIn, NotSignedIn, Scope.Scope> =>
  Effect.gen(function* () {
    const { name, args, homeIn, wantsCode } = PROGRAMS[kind];
    const shown = yield* Deferred.make<
      { readonly link: string; readonly code: string | null },
      NotSignedIn
    >();
    const ended = yield* Deferred.make<void, NotSignedIn>();
    const stop = (why: string) => {
      Deferred.doneUnsafe(shown, Effect.fail(notSignedIn(why)));
      Deferred.doneUnsafe(ended, Effect.fail(notSignedIn(why)));
    };
    const program = yield* Effect.acquireRelease(
      Effect.sync(() => {
        if (kind === 'Codex') mkdirSync(home, { recursive: true });
        return spawn(programIn(path, name) ?? name, args, {
          env: {
            ...process.env,
            PATH: path,
            BROWSER: NO_BROWSER,
            ...(homeIn === null
              ? {}
              : { [homeIn]: home === usualHome ? undefined : home }),
          },
          stdio: ['pipe', 'pipe', 'ignore'],
        });
      }),
      (running) => Effect.sync(() => running.kill()),
    );
    let said = '';
    let isCodeGiven = false;
    program.stdout.on('data', (part: Buffer) => {
      said += part.toString();
      const found = shownIn(said, wantsCode);
      if (found !== null) Deferred.doneUnsafe(shown, Effect.succeed(found));
    });
    program.stdin.on('error', () => undefined);
    program.on('error', () => stop(`${kind} could not be started.`));
    program.on('exit', (exitCode) => {
      if (exitCode === 0) Deferred.doneUnsafe(ended, Effect.void);
      else
        stop(
          isCodeGiven
            ? 'That code was not accepted. Try again.'
            : `${kind} stopped before you were signed in.`,
        );
    });
    const { link, code } = yield* Deferred.await(shown).pipe(
      Effect.timeoutOrElse({
        duration: LINK_PATIENCE,
        orElse: () =>
          Effect.fail(notSignedIn(`${kind} gave no link. Try again.`)),
      }),
    );
    return {
      link,
      code,
      wantsCode,
      giveCode: (given) =>
        Effect.sync(() => {
          isCodeGiven = true;
          program.stdin.write(`${given.trim()}\n`);
        }),
      ended: Deferred.await(ended).pipe(
        Effect.timeoutOrElse({
          duration: PATIENCE,
          orElse: () =>
            Effect.fail(notSignedIn('It took too long. Try again.')),
        }),
      ),
    };
  });
