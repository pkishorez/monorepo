import { execFile } from 'node:child_process';
import { Duration, Effect, Option, Schema } from 'effect';
import { ChecksFailed } from '@kestack/connect-plugin-contract/server';
import { passedEnv } from './env.js';

const WITHIN = Duration.seconds(30);

const decode = Schema.decodeUnknownOption(Schema.fromJsonString(ChecksFailed));

const lastLine = (text: string) => text.trim().split(/\r?\n/).at(-1) ?? '';

export const answeredChecks = (program: string, args: ReadonlyArray<string>) =>
  Effect.callback<ReadonlyArray<string>>((resume) => {
    const child = execFile(
      program,
      [...args],
      {
        env: passedEnv(process.env),
        timeout: Duration.toMillis(WITHIN),
      },
      (error, stdout, stderr) => {
        const failed = decode(lastLine(stdout));
        resume(
          Effect.succeed(
            Option.isSome(failed)
              ? failed.value
              : [
                  `Its setup checks could not run: ${lastLine(stderr) || error?.message || 'they said nothing'}`,
                ],
          ),
        );
      },
    );
    return Effect.sync(() => child.kill());
  });
