import { Effect } from 'effect';
import {
  type Caller,
  pluginCaller,
  readCredential,
  verifyCredential,
} from '@kestack/connect-protocol/forward';
import type { PluginEntry } from '@kestack/connect-protocol/hub';
import type { Reach } from '@kestack/connect-protocol/package';
import type { McpComputer } from './computer.js';

export interface Signed {
  readonly user: string;
  readonly caller: Caller;
}

export type Source = (bearer: string) => Effect.Effect<Signed | null>;

export const tokenSource =
  (userOf: (token: string) => Effect.Effect<string | null>): Source =>
  (bearer) =>
    Effect.map(userOf(bearer), (user) =>
      user === null ? null : { user, caller: { _tag: 'You' } },
    );

export const credentialCaller = (
  entry: PluginEntry,
  reach: Reach | undefined,
): Caller =>
  pluginCaller({ name: entry.name, official: entry.official, reach });

export const credentialSource =
  (options: {
    readonly computers: (
      userId: string,
    ) => Effect.Effect<ReadonlyArray<McpComputer>>;
    readonly plugins: (
      userId: string,
    ) => Effect.Effect<ReadonlyArray<PluginEntry>>;
    readonly now: () => number;
  }): Source =>
  (bearer) =>
    Effect.gen(function* () {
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

export const whoCalls =
  (sources: ReadonlyArray<Source>) =>
  (request: Request): Effect.Effect<Signed | null> =>
    Effect.gen(function* () {
      const bearer = BEARER.exec(request.headers.get('authorization') ?? '');
      if (bearer === null) return null;
      for (const source of sources) {
        const signed = yield* source(bearer[1]!);
        if (signed !== null) return signed;
      }
      return null;
    });
