import { Effect } from 'effect';
import type { Definition } from '@kestack/workbench';
import {
  currentInstance,
  InstanceRefused,
  isUp,
} from '../../../rpc/workbench/contract/index.js';
import type { Asked, Instance } from '../../../rpc/workbench/contract/index.js';
import { claimNumber } from './kept.js';
import { appsUsedBy, instanceName } from './naming.js';
import type { App, Place } from './naming.js';
import { wayNamed } from './plan.js';

export interface ToStart {
  readonly id: string;
  readonly app: App;
  readonly way: string;
  readonly name: string;
}

const refuse = (message: string) =>
  Effect.fail(new InstanceRefused({ message }));

const usedFirst = (apps: Definition['apps']) => {
  const ordered = new Set<string>();
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const way of apps[id]?.ways ?? []) appsUsedBy(way).forEach(visit);
    ordered.add(id);
  };
  Object.keys(apps).forEach(visit);
  return [...ordered].flatMap((id) => {
    const app = apps[id];
    return app === undefined ? [] : [[id, app] as const];
  });
};

export const toStart = (
  { apps }: Definition,
  { path, worktree }: Place,
  instances: ReadonlyArray<Instance>,
  asked: Asked,
): Effect.Effect<ReadonlyArray<ToStart>, InstanceRefused> =>
  Effect.gen(function* () {
    const appNamed = (id: string) => {
      const app = apps[id];
      return app === undefined
        ? refuse(
            `There is no app ${id}. There are: ${Object.keys(apps).join(', ')}.`,
          )
        : Effect.succeed(app);
    };
    if (asked._tag === 'App') {
      const { app: id, way: wayName } = asked;
      const app = yield* appNamed(id);
      const way = app.ways.find(({ name }) => name === wayName);
      if (way === undefined)
        return yield* refuse(
          `${id} has no way ${wayName}. It has: ${app.ways.map(({ name }) => name).join(', ')}.`,
        );
      const name = instanceName(id, app, way);
      const isMany = app.instances === 'many-per-worktree';
      return [
        {
          id,
          app,
          way: wayName,
          name: isMany ? claimNumber(path, name) : name,
        },
      ];
    }
    if (asked._tag === 'Instance') {
      const found = instances.find(({ name }) => name === asked.name);
      if (found === undefined)
        return yield* refuse(
          `There is no Instance ${asked.name} in ${worktree}.`,
        );
      const { app: id, way, name } = found;
      return [{ id, app: yield* appNamed(id), way, name }];
    }
    return usedFirst(apps)
      .filter(
        ([id, { group, onlyForTests }]) =>
          !onlyForTests &&
          (asked._tag === 'All' || group === asked.group) &&
          !instances.some((one) => one.app === id && isUp(one)),
      )
      .map(([id, app]) => {
        const latest = currentInstance(instances, id);
        const way = wayNamed(app, latest?.way ?? null);
        const name = instanceName(id, app, way);
        return {
          id,
          app,
          way: way.name,
          name:
            app.instances === 'one-per-worktree'
              ? name
              : (latest?.name ?? claimNumber(path, name)),
        };
      });
  });
