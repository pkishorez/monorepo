import { execFile } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { Effect, Option, Schema } from 'effect';
import { AccountsFailed } from '../../contract/index.ts';

const OLDEST = '2.1.332';

const TAKES_AT_MOST = 10 * 60 * 1000;

const ANSWERS_WITHIN = 10_000;

const INSTALLER =
  'set -o pipefail; curl -fsSL https://claude.ai/install.sh | bash';

const NATIVE = /\/claude\/versions\//;

const VERSION = /\d+\.\d+\.\d+/;

const NO_UPDATES = 'DISABLE_UPDATES';

const NOT_ALONE = 'DISABLE_AUTOUPDATER';

const Settings = Schema.fromJsonString(
  Schema.Struct({
    env: Schema.optionalKey(Schema.Record(Schema.String, Schema.String)),
  }),
);

export const isOlder = (version: string, than: string): boolean => {
  const [mine, other] = [version, than].map((one) =>
    one.split('.').map(Number),
  );
  for (const [at, part] of (other ?? []).entries()) {
    const own = mine?.[at] ?? 0;
    if (own !== part) return own < part;
  }
  return false;
};

const settingsEnv = (): Readonly<Record<string, string>> => {
  try {
    const text = readFileSync(
      join(homedir(), '.claude', 'settings.json'),
      'utf8',
    );
    const read = Schema.decodeUnknownOption(Settings)(text);
    return Option.getOrUndefined(read)?.env ?? {};
  } catch {
    return {};
  }
};

const isOn = (value: string | undefined) =>
  value !== undefined && !['', '0', 'false'].includes(value.toLowerCase());

const said = (
  program: string,
  args: ReadonlyArray<string>,
  path: string,
  {
    env = process.env,
    timeout = TAKES_AT_MOST,
  }: { readonly env?: NodeJS.ProcessEnv; readonly timeout?: number } = {},
): Effect.Effect<string, AccountsFailed> =>
  Effect.callback((resume) => {
    const running = execFile(
      program,
      args,
      { env: { ...env, PATH: path }, timeout },
      (error, out, problems) => {
        if (error === null) return resume(Effect.succeed(out));
        const last = `${out}\n${problems}`.trim().split('\n').at(-1);
        resume(
          Effect.fail(
            new AccountsFailed({
              why: last === undefined || last === '' ? error.message : last,
            }),
          ),
        );
      },
    );
    running.stdin?.end();
    return Effect.sync(() => running.kill());
  });

const versionOf = (program: string, path: string) =>
  said(program, ['--version'], path, { timeout: ANSWERS_WITHIN }).pipe(
    Effect.map((words) => VERSION.exec(words)?.[0] ?? null),
    Effect.orElseSucceed(() => null),
  );

export const programIn = (path: string) =>
  path
    .split(delimiter)
    .filter((folder) => folder !== '')
    .map((folder) => join(folder, 'claude'))
    .find((file) => existsSync(file));

export const aboutClaude = (path: string) =>
  Effect.gen(function* () {
    const program = programIn(path);
    if (program === undefined) return undefined;
    const version = yield* versionOf(program, path);
    const env = { ...settingsEnv(), ...process.env };
    const updatesItself =
      NATIVE.test(realpathSync(program)) && !isOn(env[NO_UPDATES]);
    return {
      program,
      version,
      isOld: version !== null && isOlder(version, OLDEST),
      updatesItself,
      updatesAlone: updatesItself && !isOn(env[NOT_ALONE]),
    };
  });

export const run = (
  program: string,
  args: ReadonlyArray<string>,
  path: string,
  env?: NodeJS.ProcessEnv,
): Effect.Effect<void, AccountsFailed> =>
  Effect.asVoid(said(program, args, path, env === undefined ? {} : { env }));

export const install = (path: string) =>
  run('/bin/bash', ['-c', INSTALLER], path);
