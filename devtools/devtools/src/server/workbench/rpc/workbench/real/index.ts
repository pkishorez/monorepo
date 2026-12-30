import { Effect, Layer, Record, Redacted } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { Browsers } from '../../../services/browsers/contract/index.js';
import { Folders } from '../../../services/folders/contract/index.js';
import { Instances } from '../../../services/instances/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { Scenarios } from '../../../services/scenarios/contract/index.js';
import { Secrets } from '../../../services/secrets/contract/index.js';
import {
  InstanceRefused,
  inUseText,
  isInUse,
  WORKBENCH_RPC_PATH,
  WorkbenchRpcs,
} from '../contract/index.js';

const handlers = WorkbenchRpcs.toLayer(
  Effect.gen(function* () {
    const projects = yield* Projects;
    const folders = yield* Folders;
    const instances = yield* Instances;
    const secrets = yield* Secrets;
    const browsers = yield* Browsers;
    const scenarios = yield* Scenarios;
    return {
      projects: () => projects.list,
      addProject: ({ folder }) => projects.add(folder),
      removeProject: ({ id }) =>
        Effect.gen(function* () {
          const found = (yield* projects.list).find(
            (project) => project.id === id,
          );
          const used = (yield* instances.list).filter(
            (one) => one.project === id && isInUse(one),
          );
          if (used.length > 0)
            return yield* new InstanceRefused({
              message: inUseText(used.map(({ name }) => name)),
            });
          yield* Effect.forEach(
            found?.worktrees ?? [],
            (worktree) =>
              Effect.ignore(
                instances.stop({
                  project: id,
                  worktree: worktree.id,
                  what: { _tag: 'All' },
                }),
              ),
            { concurrency: 'unbounded' },
          );
          return yield* projects.remove(id);
        }),
      folders: ({ path }) => folders.list(path),
      apps: instances.apps,
      instances: () => instances.list,
      start: instances.start,
      stop: instances.stop,
      deleteInstance: instances.remove,
      log: instances.log,
      browsers: () => instances.browsers,
      openBrowser: instances.openBrowser,
      closeBrowser: ({ id }) => Effect.as(instances.closeBrowser(id), id),
      actInBrowser: ({ id, acts }) =>
        Effect.ignore(
          Effect.flatMap(browsers.page(id), ({ act }) => act(acts)),
        ),
      scenarios: scenarios.list,
      scenarioRuns: () => scenarios.runs,
      playScenarios: scenarios.play,
      stopScenarios: () => scenarios.stop,
      keepSecrets: ({ project, values }) =>
        secrets.keep(project, Record.map(values, Redacted.value)),
    };
  }),
);

export const workbenchRpcs = RpcServer.layerHttp({
  group: WorkbenchRpcs,
  path: WORKBENCH_RPC_PATH,
  protocol: 'http',
}).pipe(Layer.provide(handlers), Layer.provide(RpcSerialization.layerNdjson));
