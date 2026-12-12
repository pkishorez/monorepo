import { Clock, Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import {
  HeartbeatApi,
  type PluginRun,
} from '@kestack/connect-protocol/heartbeat';
import { signCredential } from '@kestack/connect-protocol/forward';
import {
  type ReleaseList,
  releaseOf,
  sourceOfRelease,
} from '@kestack/connect-protocol/releases';
import type { PluginEntry } from '@kestack/connect-protocol/hub';
import { runOf } from './runs.js';
import type { ApiStore } from './store.js';

const sourceOf = (releases: ReleaseList, entry: PluginEntry) => {
  if (entry.source._tag !== 'Official') return entry.source;
  const release = releaseOf(releases, entry.name);
  return release === null ? entry.source : sourceOfRelease(release);
};

export const heartbeatHandlers = (store: ApiStore, releases: ReleaseList) =>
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
        );
        const list = yield* store.plugins.list(userId);
        const at = yield* Clock.currentTimeMillis;
        const plugins = yield* Effect.forEach(list, (entry) =>
          Effect.map(
            Effect.promise(() =>
              signCredential(computer.key, {
                user: userId,
                computer: computer.id,
                plugin: entry.name,
                at,
              }),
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
