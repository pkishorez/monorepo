import type { InstanceOf } from '@kestack/kabuki/types';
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

export const projectsOf = ({ data }: Seen) =>
  valueOf(data?.known?.value)?.projects ?? NONE;

export const worktreesOf = ({ data }: Seen) =>
  valueOf(data?.worktrees?.value)?.worktrees ?? NONE;

export const packagesOf = (seen: Seen) => {
  const wanted = seen.model.filter.trim().toLowerCase();
  const shown = (valueOf(seen.data?.packages?.value)?.packages ?? NONE).filter(
    ({ name, path }) =>
      name.toLowerCase().includes(wanted) ||
      path.toLowerCase().includes(wanted),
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
