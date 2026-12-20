import type { InstanceOf } from '@kestack/kabuki/types';
import { fakeAppAt, openOf } from '../../../shared/index.js';
import type { FakeAppsShape } from '../shape.js';

type FakeApps = InstanceOf<typeof FakeAppsShape>;
type Read = FakeApps['data']['known']['value'];

interface Seen {
  readonly data?: {
    readonly known?: { readonly value: Read };
    readonly open?: { readonly value: FakeApps['data']['open']['value'] };
  };
}

const NONE = [] as const;

export const readOf = ({ data }: Seen): Read =>
  data?.known?.value ?? { _tag: 'Pending' };

const knownOf = (seen: Seen) => {
  const read = readOf(seen);
  return read._tag === 'Pending' ? undefined : read.value;
};

export const runningOf = (seen: Seen) => knownOf(seen)?.running ?? NONE;

export const keptOf = (seen: Seen) => knownOf(seen)?.kept ?? NONE;

export const urlOf = (seen: Seen, id: string) =>
  runningOf(seen).find((app) => app.id === id)?.url ?? null;

export const tabsOpenIn = (seen: Seen, id: string) => {
  const count = openOf(seen).filter(
    ({ url, leftAt }) => leftAt === null && fakeAppAt(url) === id,
  ).length;
  if (count === 0) return null;
  return count === 1 ? '1 tab open' : `${count} tabs open`;
};

export const projectsOf = (seen: Seen) => knownOf(seen)?.projects ?? NONE;

export const soleProjectOf = (seen: Seen) => {
  const [only, ...more] = projectsOf(seen);
  return only !== undefined && only.found && more.length === 0 ? only : null;
};

type Kept = ReturnType<typeof keptOf>[number];

interface Group {
  readonly key: string;
  readonly title: string;
  readonly branch: string | null;
  readonly apps: ReadonlyArray<Kept>;
}

const rankOf = (
  projects: ReturnType<typeof projectsOf>,
  { where }: Kept,
): readonly [number, number, string] => {
  const at = projects.findIndex(({ folder }) => folder === where.repository);
  return at === -1
    ? [projects.length, 0, '']
    : [at, where.worktree === null ? 0 : 1, where.worktree ?? ''];
};

const groupOf = (projects: ReturnType<typeof projectsOf>, { where }: Kept) => {
  const project = projects.find(({ folder }) => folder === where.repository);
  return project === undefined
    ? { key: 'other', title: 'Other', branch: null }
    : {
        key: `${project.id}/${where.worktree ?? ''}`,
        title: `${project.name} › ${where.worktree ?? where.repo}`,
        branch: where.branch,
      };
};

export const groupsOf = (seen: Seen): ReadonlyArray<Group> => {
  const projects = projectsOf(seen);
  const sorted = [...keptOf(seen)].sort((one, other) => {
    const [a, b, c] = rankOf(projects, one);
    const [x, y, z] = rankOf(projects, other);
    return a - x || b - y || c.localeCompare(z);
  });
  return sorted.reduce<ReadonlyArray<Group>>((groups, app) => {
    const group = groupOf(projects, app);
    const last = groups.at(-1);
    return last?.key === group.key
      ? [...groups.slice(0, -1), { ...last, apps: [...last.apps, app] }]
      : [...groups, { ...group, apps: [app] }];
  }, []);
};
