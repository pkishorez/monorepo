import { spawn } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';
import { Deferred, Effect } from 'effect';
import type { Scope } from 'effect';
import { NotSignedIn } from '../../contract/index.ts';
import type { SigningIn } from '../../contract/index.ts';

const PATIENCE = '15 minutes';

const LINK_PATIENCE = '30 seconds';

const NO_BROWSER = '/usr/bin/true';

const LINK = /https:\/\/\S+(?=\s)/;

export interface Claude {
  readonly program: string;
  readonly env: NodeJS.ProcessEnv;
}

export const linkIn = (said: string): string | undefined =>
  LINK.exec(stripVTControlCharacters(said))?.[0];

const notSignedIn = (why: string) => new NotSignedIn({ why });

export const signInWith = ({
  program,
  env,
}: Claude): Effect.Effect<SigningIn, NotSignedIn, Scope.Scope> =>
  Effect.gen(function* () {
    const shown = yield* Deferred.make<string, NotSignedIn>();
    const ended = yield* Deferred.make<void, NotSignedIn>();
    const stop = (why: string) => {
      Deferred.doneUnsafe(shown, Effect.fail(notSignedIn(why)));
      Deferred.doneUnsafe(ended, Effect.fail(notSignedIn(why)));
    };
    const running = yield* Effect.acquireRelease(
      Effect.sync(() =>
        spawn(program, ['auth', 'login'], {
          env: { ...env, BROWSER: NO_BROWSER },
          stdio: ['pipe', 'pipe', 'ignore'],
        }),
      ),
      (one) => Effect.sync(() => one.kill()),
    );
    let said = '';
    let isCodeGiven = false;
    running.stdout.on('data', (part: Buffer) => {
      said += part.toString();
      const link = linkIn(said);
      if (link !== undefined) Deferred.doneUnsafe(shown, Effect.succeed(link));
    });
    running.stdin.on('error', () => undefined);
    running.on('error', () => stop('Claude Code could not be started.'));
    running.on('exit', (exitCode) => {
      if (exitCode === 0) Deferred.doneUnsafe(ended, Effect.void);
      else
        stop(
          isCodeGiven
            ? 'That code was not accepted. Try again.'
            : 'Claude Code stopped before you were signed in.',
        );
    });
    const link = yield* Deferred.await(shown).pipe(
      Effect.timeoutOrElse({
        duration: LINK_PATIENCE,
        orElse: () =>
          Effect.fail(notSignedIn('Claude Code gave no link. Try again.')),
      }),
    );
    return {
      link,
      code: null,
      wantsCode: true,
      giveCode: (given: string) =>
        Effect.sync(() => {
          isCodeGiven = true;
          running.stdin.write(`${given.trim()}\n`);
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
