import { Effect, Option, Schema, Stream } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { Rpc, RpcClient, RpcClientError, RpcGroup } from 'effect/rpc';
import {
  Bundle,
  type BundleFile,
  pluginBundlePath,
  pluginComputerPath,
  pluginLinkPath,
} from '@kestack/connect-cloud-contract/forward';
import {
  type CallAsked,
  CallFailed,
  type FileAsked,
  FileNotFound,
  type FilePart,
} from '@kestack/connect-host-contract';
import { RPC_PATH } from '@kestack/connect-plugin-contract/server';
import {
  encodedPath,
  type LinkAsked,
  LinkGiven,
} from '@kestack/connect-plugin-contract/shared';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { type PluginAt, Refused, type Source } from '../contract/index.ts';

export const FILES_PATH = '/files/';

export interface SignedIn {
  readonly credentials: RequestCredentials;
  readonly headers: Readonly<Record<string, string>>;
}

export type Signing = (account: string) => Effect.Effect<SignedIn, Refused>;

const refused = (reason: string) => new Refused({ reason });

const whyOf = (status: number) => {
  switch (status) {
    case 401:
    case 403:
      return 'Cloud didn’t let this app reach that Computer.';
    case 404:
      return 'Cloud doesn’t list that Computer for this app.';
    case 409:
      return 'That Computer’s Connect is too old for this.';
    case 426:
      return 'That Computer needs an update first: tap Update on it in Computers.';
    default:
      return status >= 500
        ? 'The Computer didn’t answer.'
        : `Cloud answered ${status}.`;
  }
};

const UNREACHED = 'Couldn’t reach Cloud.';

const Answer = Schema.Unknown;

const InputOrNone = Schema.UndefinedOr(Schema.Unknown);

const answerGroup = (action: string) =>
  RpcGroup.make(
    Rpc.make(action, { payload: InputOrNone, success: Answer, error: Answer }),
  );

const streamGroup = (action: string) =>
  RpcGroup.make(
    Rpc.make(action, {
      payload: InputOrNone,
      success: Answer,
      error: Answer,
      stream: true,
    }),
  );

type Asking = (input: unknown) => Effect.Effect<unknown, unknown>;

type Following = (input: unknown) => Stream.Stream<unknown, unknown>;

const askerOf = <A>(rpc: unknown, action: string) =>
  (rpc as Readonly<Record<string, A>>)[action]!;

const watched = () => {
  let status: number | null = null;
  const fetchWatched: typeof globalThis.fetch = async (input, init) => {
    const response = await globalThis.fetch(input, init);
    if (!response.ok) status = response.status;
    return response;
  };
  return {
    fetch: fetchWatched,
    failed: (error: unknown): CallFailed | Refused =>
      error instanceof RpcClientError.RpcClientError
        ? refused(status === null ? UNREACHED : whyOf(status))
        : new CallFailed({
            error: Schema.decodeUnknownSync(Schema.Json)(error),
          }),
  };
};

const urlOf = (connect: string, path: string) => `${connect}${path}`;

const rangeOf = ({ range }: FileAsked) =>
  range === undefined
    ? {}
    : { range: `bytes=${range.offset}-${range.offset + range.length - 1}` };

const sizeOf = (response: Response) => {
  const whole = /\/(\d+)$/.exec(response.headers.get('content-range') ?? '');
  if (whole !== null) return Number(whole[1]);
  const length = response.headers.get('content-length');
  return length === null ? null : Number(length);
};

const partsOf = (response: Response): Stream.Stream<FilePart, Refused> => {
  const head: FilePart = {
    _tag: 'Head',
    size: sizeOf(response),
    type: response.headers.get('content-type'),
  };
  const { body } = response;
  return Stream.concat(
    Stream.make(head),
    body === null
      ? Stream.empty
      : Stream.fromReadableStream({
          evaluate: () => body,
          onError: () => refused('The file was cut off on its way.'),
        }).pipe(
          Stream.map((bytes): FilePart => ({
            _tag: 'Bytes',
            bytes: new Uint8Array(bytes),
          })),
        ),
  );
};

const decodeBundle = Schema.decodeUnknownOption(Bundle);

const decodeLink = Schema.decodeUnknownOption(LinkGiven);

export const relayOver = (connect: string, signing: Signing) => {
  const fetched = (
    account: string,
    path: string,
    init: RequestInit = {},
  ): Effect.Effect<Response, Refused> =>
    Effect.flatMap(signing(account), ({ credentials, headers }) =>
      Effect.tryPromise({
        try: (signal) =>
          globalThis.fetch(urlOf(connect, path), {
            ...init,
            credentials,
            cache: 'no-store',
            signal,
            headers: {
              ...headers,
              ...(init.headers as Record<string, string>),
            },
          }),
        catch: () => refused(UNREACHED),
      }),
    );

  const protocolOf = (at: PluginAt, computer: string) =>
    Effect.map(signing(at.account), ({ credentials, headers }) => ({
      url: urlOf(connect, pluginComputerPath(at.plugin, computer, RPC_PATH)),
      credentials,
      headers,
    }));

  const call = (at: PluginAt, asked: CallAsked) => {
    const line = watched();
    const group = answerGroup(asked.action);
    return Effect.gen(function* () {
      const options = yield* protocolOf(at, asked.computer);
      const rpc = yield* RpcClient.make(group).pipe(
        Effect.provide(client(group, options)),
      );
      return yield* askerOf<Asking>(
        rpc,
        asked.action,
      )(asked.input).pipe(Effect.mapError(line.failed));
    }).pipe(
      Effect.scoped,
      Effect.provideService(FetchHttpClient.Fetch, line.fetch),
      Effect.catchDefect(() =>
        Effect.fail(refused('The app failed on its Computer.')),
      ),
      Effect.map((answer) => Schema.decodeUnknownSync(Schema.Json)(answer)),
    );
  };

  const stream = (at: PluginAt, asked: CallAsked) => {
    const line = watched();
    const group = streamGroup(asked.action);
    return Stream.unwrap(
      Effect.gen(function* () {
        const options = yield* protocolOf(at, asked.computer);
        const rpc = yield* RpcClient.make(group).pipe(
          Effect.provide(client(group, options)),
        );
        return askerOf<Following>(rpc, asked.action)(asked.input);
      }),
    ).pipe(
      Stream.mapError(line.failed),
      Stream.provideService(FetchHttpClient.Fetch, line.fetch),
      Stream.map((answer) => Schema.decodeUnknownSync(Schema.Json)(answer)),
    );
  };

  const readFile = (at: PluginAt, asked: FileAsked) =>
    Stream.unwrap(
      fetched(
        at.account,
        pluginComputerPath(
          at.plugin,
          asked.computer,
          `${FILES_PATH}${encodedPath(asked.path)}`,
        ),
        { headers: rangeOf(asked) },
      ).pipe(
        Effect.flatMap(
          (
            response,
          ): Effect.Effect<
            Stream.Stream<FilePart, Refused>,
            FileNotFound | Refused
          > =>
            response.status === 404
              ? Effect.fail(new FileNotFound({ path: asked.path }))
              : response.ok
                ? Effect.succeed(partsOf(response))
                : Effect.fail(refused(whyOf(response.status))),
        ),
      ),
    );

  const fileLink = (at: PluginAt, asked: LinkAsked) =>
    fetched(at.account, pluginLinkPath(at.plugin), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(asked),
    }).pipe(
      Effect.flatMap(
        (response): Effect.Effect<unknown, FileNotFound | Refused> =>
          response.status === 404
            ? Effect.fail(new FileNotFound({ path: asked.path }))
            : response.ok
              ? Effect.tryPromise({
                  try: () => response.json() as Promise<unknown>,
                  catch: () => refused('Cloud’s link was unreadable.'),
                })
              : Effect.fail(refused(whyOf(response.status))),
      ),
      Effect.flatMap((read) =>
        Option.match(decodeLink(read), {
          onNone: () => Effect.fail(refused('Cloud’s link was unreadable.')),
          onSome: (given) =>
            Effect.succeed({ ...given, url: new URL(given.url, connect).href }),
        }),
      ),
    );

  const bundlePath = (plugin: string) => pluginBundlePath(plugin);

  const bundle = (at: PluginAt) =>
    fetched(at.account, bundlePath(at.plugin)).pipe(
      Effect.flatMap((response) =>
        response.ok
          ? Effect.tryPromise({
              try: () => response.json() as Promise<unknown>,
              catch: () =>
                refused('Cloud’s list of the app’s files was cut off.'),
            })
          : Effect.fail(
              refused(
                response.status === 404
                  ? 'Cloud has no page for this app yet.'
                  : whyOf(response.status),
              ),
            ),
      ),
      Effect.flatMap((read) =>
        Option.match(decodeBundle(read), {
          onNone: () =>
            Effect.fail(
              refused('Cloud’s list of the app’s files was unreadable.'),
            ),
          onSome: Effect.succeed,
        }),
      ),
    );

  const filePathOf = (plugin: string, file: BundleFile) =>
    new URL(file.path, `https://bundle${bundlePath(plugin)}`).pathname;

  const bundleFile = (at: PluginAt, file: BundleFile) =>
    fetched(at.account, filePathOf(at.plugin, file)).pipe(
      Effect.flatMap((response) =>
        response.ok
          ? Effect.tryPromise({
              try: () => response.arrayBuffer(),
              catch: () => refused(`${file.path} was cut off on its way.`),
            })
          : Effect.fail(refused(`${file.path}: ${whyOf(response.status)}`)),
      ),
      Effect.map((bytes) => new Uint8Array(bytes)),
    );

  const bundleSource = (at: PluginAt) =>
    Effect.map(signing(at.account), ({ headers }): Source => ({
      url: urlOf(connect, bundlePath(at.plugin)),
      headers,
    }));

  return { call, stream, readFile, fileLink, bundle, bundleFile, bundleSource };
};
