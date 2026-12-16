import { Clock, Context, Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import {
  HeartbeatApi,
  type PluginRun,
} from '@kestack/connect-cloud-contract/heartbeat';
import {
  type ReleaseList,
  releaseOf,
  sourceOfRelease,
} from '@kestack/connect-cloud-contract/releases';
import type { PluginEntry } from '@kestack/connect-cloud-contract/hub';
import { runOf } from './runs.js';
import type { Signer, Store } from '../services/index.js';

const sourceOf = (releases: ReleaseList, entry: PluginEntry) => {
  if (entry.source._tag !== 'Official') return entry.source;
  const release = releaseOf(releases, entry.name);
  return release === null ? entry.source : sourceOfRelease(release);
};

export class ToldContracts extends Context.Service<
  ToldContracts,
  Readonly<Record<string, number>> | null
>()('Cloud/ToldContracts') {}

export const heartbeatHandlers = (
  store: Store,
  signer: Signer,
  releases: ReleaseList,
) =>
  HeartbeatApi.toLayer({
    Report: (report) =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        const userId = principal.user.id;
        const computer = yield* store.computers.report(
          {
            userId,
            signInId:
              principal.kind === 'session' ? principal.session.id : null,
          },
          report,
          yield* ToldContracts,
        );
        const list = yield* store.plugins.list(userId);
        const at = yield* Clock.currentTimeMillis;
        const plugins = yield* Effect.forEach(list, (entry) =>
          Effect.map(
            Effect.promise(() =>
              signer.credential(computer, userId, entry.name, at),
            ),
            (credential): PluginRun => {
              const { runner, running } = runOf(computer, entry.name);
              return {
                plugin: entry.name,
                source: sourceOf(releases, entry),
                official: entry.official,
                on: !entry.off.includes(computer.id),
                running,
                runner,
                credential,
              };
            },
          ),
        );
        return { plugins };
      }),
    Remove: ({ id }) =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        yield* store.computers.remove(principal.user.id, id);
      }),
  });
