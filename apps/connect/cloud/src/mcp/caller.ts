import { Effect } from 'effect';
import {
  type Caller,
  type Reach,
} from '@kestack/connect-plugin-contract/shared';
import {
  pluginCaller,
  readChatCredential,
  readCredential,
  verifyChatCredential,
  verifyCredential,
} from '@kestack/connect-cloud-contract/forward';
import type { PluginEntry } from '@kestack/connect-cloud-contract/hub';
import type { McpComputer } from './computer.js';

export interface Signed {
  readonly user: string;
  readonly caller: Caller;
}

export const credentialCaller = (
  entry: PluginEntry,
  reach: Reach | undefined,
): Caller =>
  pluginCaller({ name: entry.name, official: entry.official, reach });

const chatSource =
  (options: CredentialOptions) =>
  (bearer: string): Effect.Effect<Signed | null> =>
    Effect.gen(function* () {
      const claimed = readChatCredential(bearer);
      if (claimed === null) return null;
      const computers = yield* options.computers(claimed.user);
      const computer = computers.find(({ id }) => id === claimed.computer);
      if (computer === undefined) return null;
      const credential = yield* Effect.promise(() =>
        verifyChatCredential(computer.key, bearer, options.now()),
      );
      if (
        credential === null ||
        !computers.some(({ id }) => id === credential.target)
      )
        return null;
      const listed = (yield* options.plugins(credential.user)).some(
        ({ name }) => name === credential.plugin,
      );
      return listed
        ? {
            user: credential.user,
            caller: {
              _tag: 'Chat',
              plugin: credential.plugin,
              computer: credential.target,
            },
          }
        : null;
    });

const credentialSource =
  (options: CredentialOptions) =>
  (bearer: string): Effect.Effect<Signed | null> =>
    Effect.gen(function* () {
      if (readChatCredential(bearer) !== null)
        return yield* chatSource(options)(bearer);
      const claimed = readCredential(bearer);
      if (claimed === null) return null;
      const computer = (yield* options.computers(claimed.user)).find(
        ({ id }) => id === claimed.computer,
      );
      if (computer === undefined) return null;
      const credential = yield* Effect.promise(() =>
        verifyCredential(computer.key, bearer, options.now()),
      );
      if (credential === null) return null;
      const entry = (yield* options.plugins(credential.user)).find(
        ({ name }) => name === credential.plugin,
      );
      if (entry === undefined) return null;
      const reach = Object.hasOwn(computer.reported, entry.name)
        ? computer.reported[entry.name]!.reach
        : undefined;
      return {
        user: credential.user,
        caller: credentialCaller(entry, reach),
      };
    });

const BEARER = /^Bearer\s+(\S+)\s*$/i;

export const whoCalls = (options: CredentialOptions) => {
  const signedBy = credentialSource(options);
  return (request: Request): Effect.Effect<Signed | null> => {
    const bearer = BEARER.exec(request.headers.get('authorization') ?? '');
    return bearer === null ? Effect.succeed(null) : signedBy(bearer[1]!);
  };
};

export interface CredentialOptions {
  readonly computers: (
    userId: string,
  ) => Effect.Effect<ReadonlyArray<McpComputer>>;
  readonly plugins: (
    userId: string,
  ) => Effect.Effect<ReadonlyArray<PluginEntry>>;
  readonly now: () => number;
}
