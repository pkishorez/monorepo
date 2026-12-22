import { Effect, Layer, Record, Redacted } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { Folders } from '../../../services/folders/contract/index.js';
import { Instances } from '../../../services/instances/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { Secrets } from '../../../services/secrets/contract/index.js';
import { WORKBENCH_RPC_PATH, WorkbenchRpcs } from '../contract/index.js';

const handlers = WorkbenchRpcs.toLayer(
  Effect.gen(function* () {
    const projects = yield* Projects;
    const folders = yield* Folders;
    const instances = yield* Instances;
    const secrets = yield* Secrets;
    return {
      projects: () => projects.list,
      addProject: ({ folder }) => projects.add(folder),
      removeProject: ({ id }) =>
        Effect.gen(function* () {
          const found = (yield* projects.list).find(
            (project) => project.id === id,
          );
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
          yield* projects.remove(id);
        }),
      folders: ({ path }) => folders.list(path),
      apps: instances.apps,
      instances: () => instances.list,
      start: instances.start,
      stop: instances.stop,
      deleteInstance: instances.remove,
      log: instances.log,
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
