import type { InstanceOf } from '@kestack/kabuki/types';
import { activeIn, steppedIn } from '../../../../../shared/index.js';
import type { AddAppShape } from '../shape.js';

type AddApp = InstanceOf<typeof AddAppShape>;
type Data = AddApp['data'];

interface Seen {
  readonly model: AddApp['model'];
  readonly state: AddApp['state'];
  readonly data?: {
    readonly [Name in keyof Data]?: { readonly value: Data[Name]['value'] };
  };
}

const NONE = [] as const;

const valueOf = <A, E>(
  read:
    | { readonly _tag: 'Pending' }
    | { readonly _tag: 'Success'; readonly value: A }
    | { readonly _tag: 'Failure'; readonly value: A | null; readonly error: E }
    | undefined,
) => (read === undefined || read._tag === 'Pending' ? null : read.value);

const matches =
  ({ model }: Seen) =>
  (...words: ReadonlyArray<string | null>) => {
    const wanted = model.filter.trim().toLowerCase();
    return words.some((word) => word?.toLowerCase().includes(wanted) === true);
  };

export const projectsOf = (seen: Seen) =>
  (valueOf(seen.data?.known?.value)?.projects ?? NONE).filter(
    ({ name, path }) => matches(seen)(name, path),
  );

export const worktreesOf = (seen: Seen) =>
  (valueOf(seen.data?.worktrees?.value)?.worktrees ?? NONE).filter(
    ({ name, branch, path }) => matches(seen)(name, branch, path),
  );

export const packagesOf = (seen: Seen) => {
  const shown = (valueOf(seen.data?.packages?.value)?.packages ?? NONE).filter(
    ({ name, path }) => matches(seen)(name, path),
  );
  return {
    apps: shown.filter(({ fakeApp }) => fakeApp),
    others: shown.filter(({ fakeApp }) => !fakeApp),
  };
};

export const addedOf = ({ data }: Seen, folder: string) =>
  valueOf(data?.known?.value)?.kept.find((one) => one.folder === folder)?.id ??
  null;

export const readOf = ({ data, state }: Seen) => {
  const read =
    state._tag === 'Projects'
      ? data?.known?.value
      : state._tag === 'Worktrees'
        ? data?.worktrees?.value
        : data?.packages?.value;
  return read ?? { _tag: 'Pending' as const };
};

export const crumbsOf = ({ model, state }: Seen) => [
  ...(model.only ? [] : [{ label: 'Projects', to: 'Projects' as const }]),
  ...(state._tag === 'Projects'
    ? []
    : [{ label: state.project.name, to: 'Worktrees' as const }]),
  ...(state._tag === 'Packages'
    ? [{ label: state.worktree.name, to: null }]
    : []),
];

const keysOf = (seen: Seen): ReadonlyArray<string> => {
  switch (seen.state._tag) {
    case 'Projects':
      return projectsOf(seen)
        .filter(({ found }) => found)
        .map(({ id }) => id);
    case 'Worktrees':
      return worktreesOf(seen).map(({ folder }) => folder);
    case 'Packages':
      return packagesOf(seen).apps.map(({ folder }) => folder);
  }
};

export const activeOf = (seen: Seen) =>
  activeIn(keysOf(seen), seen.model.active);

export const steppedOf = (seen: Seen, by: 1 | -1) =>
  steppedIn(keysOf(seen), seen.model.active, by);

export const chosenOf = (seen: Seen) => {
  const active = activeOf(seen);
  if (active === null) return null;
  switch (seen.state._tag) {
    case 'Projects': {
      const project = projectsOf(seen).find(({ id }) => id === active);
      return project === undefined
        ? null
        : { _tag: 'ProjectChosen' as const, project };
    }
    case 'Worktrees': {
      const worktree = worktreesOf(seen).find(
        ({ folder }) => folder === active,
      );
      return worktree === undefined
        ? null
        : { _tag: 'WorktreeChosen' as const, worktree };
    }
    case 'Packages':
      return { _tag: 'PackageChosen' as const, folder: active };
  }
};

export const backOf = ({ model, state }: Seen) =>
  state._tag === 'Packages'
    ? { _tag: 'WentBack' as const, to: 'Worktrees' as const }
    : state._tag === 'Worktrees' && !model.only
      ? { _tag: 'WentBack' as const, to: 'Projects' as const }
      : null;

export const filterLabelOf = ({ state }: Seen) =>
  state._tag === 'Projects'
    ? 'Filter projects'
    : state._tag === 'Worktrees'
      ? 'Filter worktrees'
      : 'Filter packages';
