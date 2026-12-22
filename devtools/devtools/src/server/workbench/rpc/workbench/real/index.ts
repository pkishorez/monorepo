import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { Folders } from '../../../services/folders/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { Reader } from '../../../services/reader/contract/index.js';
import {
  WORKBENCH_RPC_PATH,
  WorkbenchRpcs,
  WorkbenchUnreadable,
} from '../contract/index.js';
import { appsIn } from './apps.js';

const handlers = WorkbenchRpcs.toLayer(
  Effect.gen(function* () {
    const projects = yield* Projects;
    const folders = yield* Folders;
    const reader = yield* Reader;
    return {
      projects: () => projects.list,
      addProject: ({ folder }) => projects.add(folder),
      removeProject: ({ id }) => projects.remove(id),
      folders: ({ path }) => folders.list(path),
      apps: ({ project, worktree }) =>
        Effect.gen(function* () {
          const found = (yield* projects.list)
            .find(({ id }) => id === project)
            ?.worktrees.find(({ id }) => id === worktree);
          if (found === undefined || !found.hasWorkbench)
            return yield* new WorkbenchUnreadable({
              file: `${project}/${worktree}`,
              message: `${worktree} has no workbench.ts.`,
            });
          return appsIn(yield* reader.read(join(found.path, 'workbench.ts')));
        }),
    };
  }),
);

export const workbenchRpcs = RpcServer.layerHttp({
  group: WorkbenchRpcs,
  path: WORKBENCH_RPC_PATH,
  protocol: 'http',
}).pipe(Layer.provide(handlers), Layer.provide(RpcSerialization.layerNdjson));
