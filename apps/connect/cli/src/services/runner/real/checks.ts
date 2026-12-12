import { execFile } from 'node:child_process';
import { Duration, Effect, Option, Schema } from 'effect';
import { ChecksFailed, PluginEnv } from '@kestack/connect-protocol/heartbeat';

const WITHIN = Duration.seconds(30);

const decode = Schema.decodeUnknownOption(Schema.fromJsonString(ChecksFailed));

const lastLine = (text: string) => text.trim().split(/\r?\n/).at(-1) ?? '';

const withoutPluginEnv = (env: NodeJS.ProcessEnv) => {
  const names: ReadonlyArray<string> = Object.values(PluginEnv);
  return Object.fromEntries(
    Object.entries(env).filter(([name]) => !names.includes(name)),
  );
};

export const answeredChecks = (program: string, args: ReadonlyArray<string>) =>
  Effect.callback<ReadonlyArray<string>>((resume) => {
    const child = execFile(
      program,
      [...args],
      {
        env: withoutPluginEnv(process.env),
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
