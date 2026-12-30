import { sep } from 'node:path';
import { Effect, Layer, Schedule } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import {
  WORKBENCH_RPC_PATH,
  WorkbenchRpcs,
} from '../server/workbench/rpc/workbench/contract/index.js';
import type { ScenarioRun } from '../server/workbench/rpc/workbench/contract/index.js';

const MARK: Readonly<Record<string, string>> = {
  Passed: '✓',
  Failed: '✗',
  Stopped: '–',
};

const seconds = (from: number | null, to: number | null) =>
  `${Math.round(((to ?? 0) - (from ?? 0)) / 1000)} s`;

const isOver = ({ status }: ScenarioRun) => MARK[status] !== undefined;

const say = (line: string) => Effect.sync(() => console.log(line));

const ASK_AGAIN = {
  schedule: Schedule.spaced('500 millis'),
  times: 60,
};

export const follow = (
  runs: Effect.Effect<ReadonlyArray<ScenarioRun>, unknown>,
  ids: ReadonlyArray<string>,
) =>
  Effect.gen(function* () {
    const said = new Set<string>();
    const sayOnce = (key: string, line: string) =>
      said.has(key)
        ? Effect.void
        : Effect.andThen(
            Effect.sync(() => said.add(key)),
            say(line),
          );
    for (;;) {
      const now = yield* Effect.retry(runs, ASK_AGAIN);
      const all = ids.flatMap((id) => now.filter((run) => run.id === id));
      for (const run of all) {
        const { id, name, steps, status, problem, startedAt, endedAt } = run;
        if (status === 'Waiting') continue;
        yield* sayOnce(id, `\n${name}`);
        for (const [at, step] of steps.entries())
          if (step.status !== 'Playing')
            yield* sayOnce(
              `${id}/${at}`,
              `  ${MARK[step.status]} ${step.name}  ${seconds(step.startedAt, step.endedAt)}`,
            );
        if (!isOver(run)) break;
        yield* sayOnce(
          `${id}/over`,
          `  ${status} in ${seconds(startedAt, endedAt)}${problem === null ? '' : `\n${problem}`}`,
        );
      }
      if (all.every(isOver))
        return all.every(({ status }) => status === 'Passed');
      yield* Effect.sleep('500 millis');
    }
  });

export const playScenarios = ({
  devtools,
  folder,
  names,
  rebuild,
  clean,
  keepOpen,
}: {
  readonly devtools: string;
  readonly folder: string;
  readonly names: ReadonlyArray<string>;
  readonly rebuild: boolean;
  readonly clean: boolean;
  readonly keepOpen: boolean;
}) =>
  Effect.gen(function* () {
    const client = yield* RpcClient.make(WorkbenchRpcs);
    const { id: project, worktrees } = yield* client.addProject({ folder });
    const place = worktrees
      .filter(
        ({ path }) => folder === path || folder.startsWith(`${path}${sep}`),
      )
      .toSorted((a, b) => b.path.length - a.path.length)[0];
    if (place === undefined) return false;
    const at = { project, worktree: place.id };
    const scenarios =
      names.length > 0
        ? names
        : (yield* client.scenarios(at)).map(({ id }) => id);
    const asked = yield* client.playScenarios({
      ...at,
      scenarios,
      rebuild,
      clean,
      keepOpen,
    });
    return yield* follow(
      client.scenarioRuns(),
      asked.map(({ id }) => id),
    );
  }).pipe(
    Effect.catch((error) =>
      Effect.as(
        say(
          error instanceof Error &&
            '_tag' in error &&
            error._tag === 'RpcClientError'
            ? `DevTools isn’t running on ${devtools}. Start it with: devtools`
            : `${error instanceof Error ? error.message : error}`,
        ),
        false,
      ),
    ),
    Effect.provide(
      RpcClient.layerProtocolHttp({
        url: `${devtools}${WORKBENCH_RPC_PATH}`,
      }).pipe(
        Layer.provide(RpcSerialization.layerNdjson),
        Layer.provide(FetchHttpClient.layer),
      ),
    ),
    Effect.scoped,
  );
