import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { Effect, Layer, Option } from 'effect';
import { McpServer } from 'effect/ai';
import { KabukiSessions } from '@kestack/devtools-kabuki/devtools';
import {
  InstanceRefused,
  isUp,
} from '../../../rpc/workbench/contract/index.js';
import type { Log } from '../../../rpc/workbench/contract/index.js';
import { Browsers } from '../../../services/browsers/contract/index.js';
import { Videos } from '../../../services/videos/contract/index.js';
import { Instances } from '../../../services/instances/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { Scenarios } from '../../../services/scenarios/contract/index.js';
import { WorkbenchTools } from '../contract/index.js';
import {
  printedApps,
  printedBrowser,
  printedVideo,
  printedInstance,
  printedProject,
  printedScenario,
} from './printed.js';

const LINES_SHOWN = 200;
const LINES_OF_A_FAILURE = 40;
const LONGEST_WAIT = 60;
const LONGEST_START = '15 minutes';
const LONGEST_OPEN = '5 minutes';
const LONGEST_RECORDING = '45 seconds';
const LONGEST_DIAL = '3 seconds';

const shortNameOf = (story: ReadonlyArray<string>) =>
  createHash('sha256').update(story.join('\n')).digest('hex').slice(0, 8);

const lastLines = (log: string, count: number) =>
  log.trimEnd().split('\n').slice(-count).join('\n');

const printedLog = ({ text, end }: Log, after: number | undefined) => {
  const shown =
    after === undefined || end < after
      ? lastLines(text, LINES_SHOWN)
      : text.slice(text.length - (end - after)).trimEnd();
  return `${shown === '' ? '(nothing new)' : shown}\n\n[after: ${end}]`;
};

const refuse = (message: string) =>
  Effect.fail(new InstanceRefused({ message }));

export const handlers = ({ evaluate }: { readonly evaluate: boolean }) =>
  WorkbenchTools.toLayer(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const instances = yield* Instances;
      const browsers = yield* Browsers;
      const videos = yield* Videos;
      const scenarios = yield* Scenarios;
      const kabukiSessions = yield* KabukiSessions;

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
              ({ path }) =>
                folder === path || folder.startsWith(`${path}${sep}`),
            )
            .toSorted((a, b) => b.path.length - a.path.length);
          return found === undefined
            ? refuse(
                `${folder} is in no project added. workbench_add_project adds one.`,
              )
            : Effect.succeed({
                project: found.project,
                worktree: found.worktree,
                path: found.path,
              });
        });

      type Place = Effect.Success<ReturnType<typeof placeWith>>;

      const rowsIn = ({ project, worktree }: Place) =>
        Effect.map(instances.list, (all) =>
          all.filter(
            (one) => one.project === project && one.worktree === worktree,
          ),
        );

      const printedRuns = (ids: ReadonlyArray<string>) =>
        Effect.gen(function* () {
          const found = (yield* scenarios.runs).filter(({ id }) =>
            ids.includes(id),
          );
          return yield* Effect.forEach(found, (run) =>
            Effect.map(scenarios.folder(run.id), (at) =>
              printedScenario(run, at),
            ),
          );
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
              (yield* instances.browsers).filter(
                (one) =>
                  one.project === place.project &&
                  one.worktree === place.worktree,
              ),
              yield* kabukiSessions.list,
            );
          }),
        workbench_start: ({
          folder,
          what,
          way,
          take_over: takeOver = false,
          rebuild = false,
        }) =>
          Effect.gen(function* () {
            const place = yield* placeWith(folder);
            const started = yield* instances.start({
              ...place,
              what: yield* instances.asked(place, what, way),
              takeOver,
              rebuild,
            });
            const names = started.map(({ name }) => name);
            if (names.length === 0) return 'everything asked for runs already';
            const answering = yield* Effect.filter(
              names,
              (name) =>
                Effect.andThen(
                  Effect.timeoutOption(
                    instances.settle({ ...place, name }),
                    LONGEST_START,
                  ),
                  instances.answers({ ...place, name }),
                ),
              { concurrency: 'unbounded' },
            );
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
                  : Effect.succeed(
                      `${printedInstance(rows, row)}${answering.includes(row.name) ? '' : '  [doesn’t answer yet: workbench_log says why]'}`,
                    ),
            );
            return lines.join('\n');
          }),
        workbench_stop: ({ folder, what }) =>
          Effect.gen(function* () {
            const place = yield* placeWith(folder);
            const stopped = yield* instances.stop({
              ...place,
              what: yield* instances.asked(place, what),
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
            return printedLog(waited, after);
          }),
        workbench_delete: ({ folder, instance: name }) =>
          Effect.gen(function* () {
            const place = yield* placeWith(folder);
            yield* instances.remove({ ...place, name });
            return `deleted ${name} and its data`;
          }),
        workbench_browser_open: ({ folder, instance: name, kind = 'Chrome' }) =>
          Effect.gen(function* () {
            const place = yield* placeWith(folder);
            const { id } = yield* instances.openBrowser({
              ...place,
              name,
              kind,
            });
            yield* Effect.timeoutOption(browsers.settle(id), LONGEST_OPEN);
            const opened = (yield* instances.browsers).find(
              (one) => one.id === id,
            );
            if (opened === undefined)
              return yield* refuse(`${id} was closed while it opened.`);
            if (opened.status === 'Open')
              yield* Effect.ignore(kabukiSessions.waitFor(id, LONGEST_DIAL));
            return printedBrowser(opened, yield* kabukiSessions.list);
          }),
        workbench_browser_close: ({ browser }) =>
          Effect.gen(function* () {
            const isThere = Effect.map(browsers.list, (all) =>
              all.some(({ id }) => id === browser),
            );
            if (!(yield* isThere))
              return yield* refuse(`There is no browser ${browser}.`);
            yield* instances.closeBrowser(browser);
            return (yield* isThere)
              ? yield* refuse(`${browser} is still closing.`)
              : `closed ${browser}`;
          }),
        workbench_browser_screenshot: ({ browser, phone = false }) =>
          Effect.catchTag(
            browsers.screenshot({ id: browser, isPhone: phone }),
            'PlaywrightFailed',
            ({ message }) => refuse(message),
          ),
        workbench_browser_log: ({ browser, after }) =>
          Effect.map(browsers.log(browser), (log) => printedLog(log, after)),
        workbench_browser_run: ({ browser, code }) =>
          evaluate
            ? Effect.flatMap(browsers.page(browser), ({ run }) =>
                run(code),
              ).pipe(
                Effect.catchTag('PlaywrightFailed', ({ message }) =>
                  refuse(message),
                ),
              )
            : refuse(
                'This DevTools Server runs no code in pages (--no-evaluate).',
              ),
        workbench_record: ({
          folder,
          instance: name,
          flow = null,
          story = null,
          size,
          sound = false,
        }) =>
          Effect.gen(function* () {
            const place = yield* placeWith(folder);
            const row = (yield* rowsIn(place)).find((one) => one.name === name);
            if (row?.status !== 'Running' || row.address === null)
              return yield* refuse(
                `${name} is no web app that runs. Start it first.`,
              );
            const shown =
              story === null ? (flow ?? '') : `story-${shortNameOf(story)}`;
            const what = [name, shown, size]
              .join('-')
              .replaceAll(/[^\w-]+/g, '-');
            const made = yield* videos
              .record({
                address: row.address,
                file: join(
                  place.path,
                  '.workbench/videos',
                  `${what}${sound ? '-sound' : ''}.mp4`,
                ),
                flow,
                story,
                size,
                hasSound: sound,
              })
              .pipe(Effect.timeoutOption(LONGEST_RECORDING));
            return Option.match(made, {
              onNone: () =>
                'Still recording. Ask again, the same, to wait for it.',
              onSome: printedVideo,
            });
          }).pipe(
            Effect.catchTag('VideoFailed', ({ message }) => refuse(message)),
          ),
        workbench_scenarios: ({ folder }) =>
          Effect.gen(function* () {
            const place = yield* placeWith(folder);
            const all = yield* scenarios.list(place);
            const runs = yield* scenarios.runs;
            const lines = yield* Effect.forEach(
              all,
              ({ id, name, group, section }, at) => {
                const last = all[at - 1];
                const heading =
                  last?.group === group && last.section.id === section.id
                    ? []
                    : [`${group}/${section.id}: ${section.about}`];
                const run = runs.find(
                  (one) =>
                    one.project === place.project &&
                    one.worktree === place.worktree &&
                    one.scenario === id,
                );
                return run === undefined
                  ? Effect.succeed([
                      ...heading,
                      `${id}  "${name}"  never played`,
                    ])
                  : Effect.map(printedRuns([run.id]), (printed) => [
                      ...heading,
                      ...printed,
                    ]);
              },
            );
            return lines.flat().join('\n\n') || 'its workbench.ts has none';
          }),
        workbench_scenario_play: ({
          folder,
          scenarios: wanted,
          rebuild = false,
          clean = false,
          keepOpen = false,
        }) =>
          Effect.gen(function* () {
            const place = yield* placeWith(folder);
            const ids =
              wanted ?? (yield* scenarios.list(place)).map(({ id }) => id);
            const asked = (yield* scenarios.play({
              ...place,
              scenarios: ids,
              rebuild,
              clean,
              keepOpen,
            })).map(({ id }) => id);
            yield* scenarios.settle(asked);
            return (yield* printedRuns(asked)).join('\n\n');
          }),
        workbench_scenario_stop: () =>
          Effect.map(scenarios.stop, (stopped) =>
            stopped.length === 0
              ? 'nothing was playing'
              : `stopped ${stopped.map(({ scenario }) => scenario).join(', ')}`,
          ),
      };
    }),
  );

const asText = (one: string) => [{ type: 'text' as const, text: one }];

export const workbenchTools = (options: { readonly evaluate: boolean }) =>
  McpServer.toolkit(WorkbenchTools, {
    content: {
      workbench_projects: asText,
      workbench_add_project: asText,
      workbench_apps: asText,
      workbench_start: asText,
      workbench_stop: asText,
      workbench_log: asText,
      workbench_delete: asText,
      workbench_browser_open: asText,
      workbench_browser_close: asText,
      workbench_browser_screenshot: (file: string) => [
        {
          type: 'image' as const,
          data: readFileSync(file),
          mimeType: 'image/png',
        },
        ...asText(file),
      ],
      workbench_browser_log: asText,
      workbench_browser_run: asText,
      workbench_record: asText,
      workbench_scenarios: asText,
      workbench_scenario_play: asText,
      workbench_scenario_stop: asText,
    },
  }).pipe(Layer.provide(handlers(options)));
