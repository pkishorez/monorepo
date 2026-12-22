import {
  isUp,
  neededBy,
  outOfDate,
} from '../../../rpc/workbench/contract/index.js';
import type {
  App,
  Browser,
  Instance,
  Project,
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
  const { name, status, address, problem } = instance;
  const old = outOfDate(all, instance);
  return [
    name,
    status,
    address,
    problem,
    old.length === 0
      ? null
      : `[uses ${old.join(' and ')} at an address it no longer has: start it again]`,
  ]
    .filter((part) => part !== null)
    .join('  ');
};

export const printedBrowser = (
  { id, status, problem, url }: Browser,
  sessions: ReadonlySet<string>,
) =>
  [
    id,
    status,
    problem ?? url,
    sessions.has(id)
      ? '[Kabuki Session connected]'
      : status === 'Open'
        ? '[no Kabuki Session]'
        : null,
  ]
    .filter((part) => part !== null)
    .join('  ');

const printedWay = ({ name, missingSecrets }: App['ways'][number]) =>
  missingSecrets.length === 0
    ? name
    : `${name} (the user must enter ${missingSecrets.join(' and ')} in DevTools first)`;

export const printedApps = (
  apps: ReadonlyArray<App>,
  instances: ReadonlyArray<Instance>,
  browsers: ReadonlyArray<Browser>,
  sessions: ReadonlySet<string>,
) =>
  apps
    .map((app) => {
      const own = instances.filter((instance) => instance.app === app.id);
      const needing = neededBy(apps, instances, app.id);
      return [
        `${app.id}${app.instances === 'many-per-worktree' ? '  [many Instances]' : ''}${app.uses.length === 0 ? '' : `  [uses ${app.uses.join(', ')}]`}`,
        ...(app.ways.length > 1
          ? [`  ways: ${app.ways.map(printedWay).join(', ')}`]
          : []),
        ...own.flatMap((instance) => [
          `  ${printedInstance(instances, instance)}`,
          ...browsers
            .filter((browser) => browser.instance === instance.name)
            .map((browser) => `    ${printedBrowser(browser, sessions)}`),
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
