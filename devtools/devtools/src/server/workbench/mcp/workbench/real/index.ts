import { sep } from 'node:path';
import { Effect, Layer } from 'effect';
import { McpServer } from 'effect/ai';
import {
  currentInstance,
  InstanceRefused,
  isUp,
} from '../../../rpc/workbench/contract/index.js';
import type { Asked } from '../../../rpc/workbench/contract/index.js';
import { Instances } from '../../../services/instances/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { WorkbenchTools } from '../contract/index.js';
import { printedApps, printedInstance, printedProject } from './printed.js';

const LINES_SHOWN = 200;
const LINES_OF_A_FAILURE = 40;
const LONGEST_WAIT = 60;
const LONGEST_START = '15 minutes';

const lastLines = (log: string, count: number) =>
  log.trimEnd().split('\n').slice(-count).join('\n');

const refuse = (message: string) =>
  Effect.fail(new InstanceRefused({ message }));

export const handlers = WorkbenchTools.toLayer(
  Effect.gen(function* () {
    const projects = yield* Projects;
    const instances = yield* Instances;

    const placeWith = (folder: string) =>
      Effect.flatMap(projects.list, (listed) => {
        const [found] = listed
          .flatMap(({ id, worktrees }) =>
            worktrees.map(({ id: worktree, path }) => ({
              project: id,
              worktree,
              path,
            })),
          )
          .filter(
            ({ path }) => folder === path || folder.startsWith(`${path}${sep}`),
          )
          .toSorted((a, b) => b.path.length - a.path.length);
        return found === undefined
          ? refuse(
              `${folder} is in no project added. workbench_add_project adds one.`,
            )
          : Effect.succeed({
              project: found.project,
              worktree: found.worktree,
            });
      });

    type Place = Effect.Success<ReturnType<typeof placeWith>>;

    const rowsIn = ({ project, worktree }: Place) =>
      Effect.map(instances.list, (all) =>
        all.filter(
          (one) => one.project === project && one.worktree === worktree,
        ),
      );

    const askedFor = (place: Place, what: string, way?: string) =>
      Effect.gen(function* () {
        const apps = yield* instances.apps(place);
        const rows = yield* rowsIn(place);
        const app = apps.find(({ id }) => id === what);
        const asked: Asked | null =
          what === 'all'
            ? { _tag: 'All' }
            : app !== undefined
              ? {
                  _tag: 'App',
                  app: app.id,
                  way:
                    way ??
                    currentInstance(rows, app.id)?.way ??
                    app.ways[0]?.name ??
                    '',
                }
              : apps.some(({ group }) => group === what)
                ? { _tag: 'Group', group: what }
                : rows.some(({ name }) => name === what)
                  ? { _tag: 'Instance', name: what }
                  : null;
        if (asked === null)
          return yield* refuse(
            `There is no ${what} here. There are: all, ${[
              ...new Set([
                ...apps.flatMap(({ group }) => (group === null ? [] : [group])),
                ...apps.map(({ id }) => id),
                ...rows.map(({ name }) => name),
              ]),
            ].join(', ')}.`,
          );
        if (way !== undefined && asked._tag !== 'App')
          return yield* refuse('Only an app has a way to run it.');
        return asked;
      });

    return {
      workbench_projects: () =>
        Effect.map(projects.list, (listed) =>
          listed.length === 0
            ? 'no project added: workbench_add_project adds one by any folder in it'
            : listed.map(printedProject).join('\n\n'),
        ),
      workbench_add_project: ({ folder }) =>
        Effect.map(projects.add(folder), printedProject),
      workbench_apps: ({ folder }) =>
        Effect.gen(function* () {
          const place = yield* placeWith(folder);
          return printedApps(
            yield* instances.apps(place),
            yield* rowsIn(place),
          );
        }),
      workbench_start: ({ folder, what, way, take_over: takeOver = false }) =>
        Effect.gen(function* () {
          const place = yield* placeWith(folder);
          const started = yield* instances.start({
            ...place,
            what: yield* askedFor(place, what, way),
            takeOver,
          });
          const names = started.map(({ name }) => name);
          if (names.length === 0) return 'everything asked for runs already';
          yield* Effect.forEach(
            names,
            (name) => instances.settle({ ...place, name }),
            { concurrency: 'unbounded', discard: true },
          ).pipe(Effect.timeoutOption(LONGEST_START));
          const rows = yield* rowsIn(place);
          const lines = yield* Effect.forEach(
            rows.filter(({ name }) => names.includes(name)),
            (row) =>
              row.status === 'Failed'
                ? Effect.map(
                    instances.log({ ...place, name: row.name }),
                    ({ text }) =>
                      `${printedInstance(rows, row)}\n${lastLines(text, LINES_OF_A_FAILURE)}`,
                  )
                : Effect.succeed(printedInstance(rows, row)),
          );
          return lines.join('\n');
        }),
      workbench_stop: ({ folder, what }) =>
        Effect.gen(function* () {
          const place = yield* placeWith(folder);
          const stopped = yield* instances.stop({
            ...place,
            what: yield* askedFor(place, what),
          });
          return stopped.length === 0
            ? 'nothing was running'
            : `stopped ${stopped.map(({ name }) => name).join(', ')}`;
        }),
      workbench_log: ({
        folder,
        instance: name,
        after,
        wait_seconds: wait = 0,
      }) =>
        Effect.gen(function* () {
          const place = yield* placeWith(folder);
          const read = instances.log({ ...place, name });
          const isOver = Effect.map(
            rowsIn(place),
            (rows) => !rows.some((row) => row.name === name && isUp(row)),
          );
          const waited =
            after === undefined
              ? yield* read
              : yield* Effect.gen(function* () {
                  const until = Math.min(wait, LONGEST_WAIT) * 4;
                  for (let tries = 0; tries < until; tries++) {
                    const log = yield* read;
                    if (log.end !== after || (yield* isOver)) return log;
                    yield* Effect.sleep('250 millis');
                  }
                  return yield* read;
                });
          const { text, end } = waited;
          const shown =
            after === undefined || end < after
              ? lastLines(text, LINES_SHOWN)
              : text.slice(text.length - (end - after)).trimEnd();
          return `${shown === '' ? '(nothing new)' : shown}\n\n[after: ${end}]`;
        }),
      workbench_delete: ({ folder, instance: name }) =>
        Effect.gen(function* () {
          const place = yield* placeWith(folder);
          yield* instances.remove({ ...place, name });
          return `deleted ${name} and its data`;
        }),
    };
  }),
);

const asText = (one: string) => [{ type: 'text' as const, text: one }];

export const workbenchTools = McpServer.toolkit(WorkbenchTools, {
  content: {
    workbench_projects: asText,
    workbench_add_project: asText,
    workbench_apps: asText,
    workbench_start: asText,
    workbench_stop: asText,
    workbench_log: asText,
    workbench_delete: asText,
  },
}).pipe(Layer.provide(handlers));
