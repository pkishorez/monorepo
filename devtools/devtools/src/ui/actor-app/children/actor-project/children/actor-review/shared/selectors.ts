import type { InstanceOf } from '@kestack/kabuki/types';
import {
  progressOf,
  sourceKeyOf,
} from '../../../../../../../server/rpc/contract/index.js';
import type { ReviewShape } from '../shape.js';
import { orderOf, rowsOf, treeOf } from './tree.js';
import type { FolderRow } from './tree.js';

type Instance = InstanceOf<typeof ReviewShape>;
type Data = Instance['data'];

interface Seen {
  readonly props?: Instance['props'];
  readonly model?: Instance['model'];
  readonly data?: Partial<{
    readonly [K in keyof Data]: { readonly value: Data[K]['value'] };
  }>;
}

const NONE = [] as const;

export const readOf = <K extends keyof Data>(
  seen: Seen,
  key: K,
): Data[K]['value'] =>
  (seen.data?.[key]?.value ?? { _tag: 'Pending' }) as Data[K]['value'];

const valueOf = <A>(
  read:
    | { readonly _tag: 'Pending' }
    | { readonly _tag: 'Success'; readonly value: A }
    | { readonly _tag: 'Failure'; readonly value: A | null },
): A | undefined =>
  read._tag === 'Pending' ? undefined : (read.value ?? undefined);

export const changedOf = (seen: Seen) => valueOf(readOf(seen, 'files'));

export const filesOf = (seen: Seen) => changedOf(seen)?.files ?? NONE;

export const marksIn = (seen: Seen) => valueOf(readOf(seen, 'marks')) ?? NONE;

export const progressIn = (seen: Seen) =>
  progressOf(filesOf(seen), marksIn(seen));

export const sourceKeyIn = (seen: Seen) => {
  const source = seen.props?.source ?? null;
  return source === null ? '' : sourceKeyOf(source);
};

const treeIn = (seen: Seen) => {
  const changed = changedOf(seen);
  return treeOf(
    changed?.files ?? NONE,
    changed?.context ?? NONE,
    seen.model?.shown === 'changes',
  );
};

export const rowsIn = (seen: Seen) =>
  rowsOf(
    treeIn(seen),
    new Set(seen.model?.closed ?? NONE),
    progressIn(seen).states,
  );

const orderIn = (seen: Seen) => orderOf(treeIn(seen));

export const nextOf = (seen: Seen) => {
  const order = orderIn(seen);
  const states = progressIn(seen).states;
  const at = order.indexOf(seen.model?.opened ?? '');
  return (
    [...order.slice(at + 1), ...order.slice(0, Math.max(at, 0))].find(
      (path) => states.get(path) !== 'reviewed',
    ) ?? null
  );
};

export const previousOf = (seen: Seen) => {
  const order = orderIn(seen);
  const at = order.indexOf(seen.model?.opened ?? '');
  return at > 0 ? (order[at - 1] ?? null) : null;
};

export const foldersIn = (seen: Seen) =>
  rowsOf(treeIn(seen), new Set(), progressIn(seen).states).filter(
    (row): row is FolderRow => row.kind === 'folder' && row.paths.length > 0,
  );

export const openedFolderOf = (seen: Seen) =>
  foldersIn(seen).find(({ folder }) => folder.path === seen.model?.opened);

export const nextFolderOf = (seen: Seen) => {
  const opened = seen.model?.opened ?? '';
  const folders = foldersIn(seen);
  const at = folders.findIndex(({ folder }) => folder.path === opened);
  return (
    folders
      .slice(at + 1)
      .find(({ folder }) => !folder.path.startsWith(`${opened}/`))?.folder
      .path ?? null
  );
};

export const previousFolderOf = (seen: Seen) => {
  const opened = seen.model?.opened ?? '';
  const folders = foldersIn(seen);
  const at = folders.findIndex(({ folder }) => folder.path === opened);
  return (
    folders
      .slice(0, Math.max(at, 0))
      .findLast(({ folder }) => !opened.startsWith(`${folder.path}/`))?.folder
      .path ?? null
  );
};

export const BIG_FOLDER = 30;

export const sectionsOf = (seen: Seen) => {
  const folder = openedFolderOf(seen);
  if (folder === undefined) return NONE;
  const { states } = progressIn(seen);
  const files = new Map(filesOf(seen).map((file) => [file.path, file]));
  const big = folder.paths.length > BIG_FOLDER;
  const toggled = new Set(seen.model?.toggled ?? NONE);
  return folder.paths.flatMap((path) => {
    const file = files.get(path);
    if (file === undefined) return [];
    const state = states.get(path) ?? 'unreviewed';
    const open = (!big && state !== 'reviewed') !== toggled.has(path);
    return [
      {
        file,
        state,
        open,
        relative: path.slice(folder.folder.path.length + 1),
      },
    ];
  });
};

export const patchesIn = (seen: Seen) =>
  new Map(
    (valueOf(readOf(seen, 'patch'))?.patches ?? NONE).map(({ path, patch }) => [
      path,
      patch,
    ]),
  );

export const openedFileOf = (seen: Seen) =>
  filesOf(seen).find(({ path }) => path === seen.model?.opened);

const counted = (count: number, one: string) =>
  `${count} ${count === 1 ? one : `${one}s`}`;

export const bannerOf = (seen: Seen) => {
  const { total, reviewed, changed, fresh } = progressIn(seen);
  if (total === 0) return '';
  const parts = [
    reviewed === 0 && changed === 0
      ? `${counted(total, 'file')} to review`
      : reviewed === total
        ? `You reviewed all ${counted(total, 'file')}`
        : `You reviewed ${reviewed} of ${counted(total, 'file')}`,
    changed > 0 ? `${changed} changed since` : null,
    fresh > 0 ? `${fresh} new since` : null,
  ];
  return parts.filter((part) => part !== null).join(' · ');
};
