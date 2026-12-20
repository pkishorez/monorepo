import type { InstanceOf } from '@kestack/kabuki/types';
import {
  progressOf,
  sourceKeyOf,
} from '../../../../../../../server/rpc/contract/index.js';
import type { ReviewShape } from '../shape.js';
import { orderOf, rowsOf, treeOf } from './tree.js';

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
