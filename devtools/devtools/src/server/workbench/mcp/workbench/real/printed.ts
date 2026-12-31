import { basename, join } from 'node:path';
import { SESSION_KINDS, isWithin } from '@kestack/devtools-kabuki/devtools';
import type { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import {
  isInUse,
  isUp,
  neededBy,
  outOfDate,
} from '../../../rpc/workbench/contract/index.js';
import type { Video } from '../../../services/videos/contract/index.js';
import type {
  App,
  Browser,
  Instance,
  Project,
  ScenarioRun,
} from '../../../rpc/workbench/contract/index.js';

export const printedProject = ({ id, path, worktrees, problem }: Project) =>
  [
    `${id}  ${path}${problem === null ? '' : `  [unreadable: ${problem}]`}`,
    ...worktrees.map(
      (worktree) =>
        `  ${worktree.name}  ${worktree.path}${worktree.hasWorkbench ? '' : '  [no workbench.ts]'}`,
    ),
  ].join('\n');

export const printedInstance = (
  all: ReadonlyArray<Instance>,
  instance: Instance,
) => {
  const { name, status, address, problem, isForTests } = instance;
  const old = outOfDate(all, instance);
  return [
    name,
    status,
    address,
    problem,
    isForTests ? '[tests started it, and it stops with them]' : null,
    isInUse(instance)
      ? '[tests are using it: it can’t be stopped until they finish]'
      : null,
    old.length === 0
      ? null
      : `[uses ${old.join(' and ')} at an address it no longer has: start it again]`,
  ]
    .filter((part) => part !== null)
    .join('  ');
};

export const printedBrowser = (
  { id, kind, status, problem, url }: Browser,
  sessions: ReadonlyArray<KabukiSessionSummary>,
) =>
  [
    id,
    kind,
    status,
    problem ?? url,
    sessions.some(
      ({ name, status: line }) => name === id && line === 'Connected',
    )
      ? '[Kabuki Session connected]'
      : status === 'Open'
        ? '[no Kabuki Session]'
        : null,
  ]
    .filter((part) => part !== null)
    .join('  ');

const printedSession = ({ name, kind, status }: KabukiSessionSummary) =>
  `${name}  ${SESSION_KINDS[kind]}  [Kabuki Session ${status.toLowerCase()}]`;

const printedWay = ({ name, missingSecrets }: App['ways'][number]) =>
  missingSecrets.length === 0
    ? name
    : `${name} (the user must enter ${missingSecrets.join(' and ')} in DevTools first)`;

export const printedApps = (
  apps: ReadonlyArray<App>,
  instances: ReadonlyArray<Instance>,
  browsers: ReadonlyArray<Browser>,
  sessions: ReadonlyArray<KabukiSessionSummary>,
) =>
  apps
    .map((app) => {
      const own = instances.filter((instance) => instance.app === app.id);
      const needing = neededBy(apps, instances, app.id);
      return [
        `${app.id}${app.instances === 'many-per-worktree' ? '  [many Instances]' : ''}${app.uses.length === 0 ? '' : `  [uses ${app.uses.join(', ')}]`}${app.onlyForTests ? '  [only for tests]' : ''}`,
        ...(app.about === null ? [] : [`  ${app.about}`]),
        ...(app.ways.length > 1
          ? [`  ways: ${app.ways.map(printedWay).join(', ')}`]
          : []),
        ...own.flatMap((instance) => [
          `  ${printedInstance(instances, instance)}`,
          ...browsers
            .filter((browser) => browser.instance === instance.name)
            .map((browser) => `    ${printedBrowser(browser, sessions)}`),
          ...sessions
            .filter(
              ({ name }) =>
                instance.placeName !== null &&
                isWithin(name, instance.placeName) &&
                !browsers.some(({ id }) => id === name),
            )
            .map((session) => `    ${printedSession(session)}`),
        ]),
        ...(own.some(isUp) || needing.length === 0
          ? []
          : [
              `  not running, and ${needing.join(' and ')} ${needing.length === 1 ? 'needs' : 'need'} it`,
            ]),
        ...(own.length === 0 ? ['  never started'] : []),
      ].join('\n');
    })
    .join('\n');

export const printedVideo = ({ file, seconds, problem }: Video) =>
  [
    file,
    `${Math.round(seconds)} s`,
    ...(problem === null ? [] : [problem]),
  ].join('\n');

const seconds = (from: number | null, to: number | null) =>
  from === null || to === null ? '' : `  ${Math.round((to - from) / 1000)} s`;

const indented = (text: string) =>
  text
    .split('\n')
    .map((line) => `      ${line}`)
    .join('\n');

export const printedScenario = (run: ScenarioRun, folder: string) =>
  [
    `${run.scenario}  "${run.name}"  ${run.status}${seconds(run.startedAt, run.endedAt)}`,
    ...run.steps.flatMap((step) => [
      `  ${step.status}  ${step.name}${seconds(step.startedAt, step.endedAt)}`,
      ...step.pictures.map(
        ({ file, browser }) =>
          `      ${join(folder, basename(new URL(file, 'http://devtools').pathname))}${browser === null ? '' : `  ${browser}`}`,
      ),
      ...(step.problem === null ? [] : [indented(step.problem)]),
    ]),
    ...(run.problem === null ||
    run.steps.some(({ problem }) => problem === run.problem)
      ? []
      : [indented(run.problem)]),
    ...(run.status === 'Failed' ? [`  its log: ${join(folder, 'log')}`] : []),
  ].join('\n');
