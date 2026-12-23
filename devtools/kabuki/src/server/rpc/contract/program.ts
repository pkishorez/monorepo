import { Config, Effect, Option, Redacted, Schema } from 'effect';

export const PROGRAM_ENV = {
  url: 'KABUKI_DEVTOOLS_URL',
  instance: 'KABUKI_DEVTOOLS_INSTANCE',
  token: 'KABUKI_DEVTOOLS_TOKEN',
} as const;

export interface ProgramDial {
  readonly url: string;
  readonly instance: string;
  readonly token: string | null;
}

export class ProgramEnvWrong extends Schema.TaggedError<ProgramEnvWrong>()(
  'ProgramEnvWrong',
  { message: Schema.String },
) {}

const INSTANCE = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/i;

const isServerUrl = (url: string) =>
  URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);

const wrong = (message: string) =>
  Effect.fail(new ProgramEnvWrong({ message }));

const given = (name: string) =>
  Effect.map(Config.option(Config.String(name)), Option.getOrNull);

export const programEnv = ({
  url,
  instance,
  token,
}: ProgramDial): Readonly<Record<string, string>> => ({
  [PROGRAM_ENV.url]: url,
  [PROGRAM_ENV.instance]: instance,
  ...(token === null ? {} : { [PROGRAM_ENV.token]: token }),
});

export const readProgramEnv: Effect.Effect<
  ProgramDial | null,
  ProgramEnvWrong | Config.ConfigError
> = Effect.gen(function* () {
  const url = yield* given(PROGRAM_ENV.url);
  const instance = yield* given(PROGRAM_ENV.instance);
  if (url === null && instance === null) return null;
  if (url === null || instance === null)
    return yield* wrong(
      `${PROGRAM_ENV.url} and ${PROGRAM_ENV.instance} go together: set both or neither.`,
    );
  if (!isServerUrl(url))
    return yield* wrong(
      `${PROGRAM_ENV.url} must be an http or https address, not “${url}”.`,
    );
  if (!INSTANCE.test(instance))
    return yield* wrong(
      `${PROGRAM_ENV.instance} must be names between dots, such as launcher-1.connect.main.shop, not “${instance}”.`,
    );
  const token = yield* Config.option(Config.Redacted(PROGRAM_ENV.token));
  return {
    url,
    instance,
    token: Option.getOrNull(Option.map(token, Redacted.value)),
  };
});

export const sessionNameIn = (instance: string, name: string) =>
  `${name}.${instance}`;

export const isWithin = (session: string, place: string) =>
  session === place || session.endsWith(`.${place}`);
