import type { InstanceOf } from '@kestack/kabuki/types';
import type { FolderPickerShape } from '../shape.js';

type FolderPicker = InstanceOf<typeof FolderPickerShape>;
type Read = FolderPicker['data']['folders']['value'];

interface Seen {
  readonly model: { readonly path: string; readonly filter: string };
  readonly data?: { readonly folders?: { readonly value: Read } };
}

const NONE = [] as const;

export const readOf = ({ data }: Seen): Read =>
  data?.folders?.value ?? { _tag: 'Pending' };

export const listOf = (seen: Seen) => {
  const read = readOf(seen);
  return read._tag === 'Pending' ? null : read.value;
};

export const shownOf = (seen: Seen) => {
  const wanted = seen.model.filter.trim().toLowerCase();
  return (listOf(seen)?.folders ?? NONE).filter(({ name }) =>
    name.toLowerCase().includes(wanted),
  );
};

export const openableOf = (seen: Seen) => {
  const list = listOf(seen);
  return list?.repository == null ? null : list.path;
};

export const statusOf = (seen: Seen) => {
  const repository = listOf(seen)?.repository;
  if (repository == null) return null;
  const { name, worktrees } = repository;
  return `A git repository: ${name}, ${worktrees} ${worktrees === 1 ? 'worktree' : 'worktrees'}`;
};

export const crumbsOf = (seen: Seen) => {
  const path = listOf(seen)?.path ?? seen.model.path;
  const home = path === '~' || path.startsWith('~/');
  const names = path
    .slice(home ? 1 : 0)
    .split('/')
    .filter((name) => name !== '');
  const below = (at: number) =>
    `${home ? '~/' : '/'}${names.slice(0, at + 1).join('/')}`;
  return [
    home ? { label: '~', path: '~' } : { label: 'Computer', path: '/' },
    ...names.map((name, at) => ({ label: name, path: below(at) })),
  ];
};
