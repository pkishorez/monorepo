import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  ProjectPullRequests,
  Source,
} from '../../../../../server/rpc/contract/index.js';
import { agoOf, filteredOf } from '../../../shared/index.js';
import type { ProjectShape } from '../shape.js';

type Instance = InstanceOf<typeof ProjectShape>;
type Data = Instance['data'];
type Model = Instance['model'];
type Side = Model['side'];

interface Seen {
  readonly props?: { readonly id: string } | undefined;
  readonly model?: Model;
  readonly data?: Partial<{
    readonly [K in keyof Data]: { readonly value: Data[K]['value'] };
  }>;
}

const NONE = [] as const;

type Read<A> =
  | { readonly _tag: 'Pending' }
  | { readonly _tag: 'Success'; readonly value: A }
  | { readonly _tag: 'Failure'; readonly value: A | null };

export const valueOf = <A>(read: Read<A> | undefined): A | undefined =>
  read === undefined || read._tag === 'Pending'
    ? undefined
    : (read.value ?? undefined);

export const readOf = <K extends keyof Data>(
  seen: Seen,
  key: K,
): Data[K]['value'] =>
  (seen.data?.[key]?.value ?? { _tag: 'Pending' }) as Data[K]['value'];

export const projectOf = (seen: Seen) =>
  valueOf(readOf(seen, 'known'))?.projects.find(
    ({ id }) => id === seen.props?.id,
  );

export const fetchedLineOf = (seen: Seen, now: number) => {
  const read = readOf(seen, 'fetched');
  if (read._tag === 'Pending') return 'Fetching…';
  if (read._tag === 'Success' && read.fetching) return 'Fetching…';
  const at = read.value?.fetchedAt ?? null;
  if (at !== null) return `Fetched ${agoOf(at, now)}`;
  return read._tag === 'Failure' ? 'Fetch failed' : 'Never fetched';
};

export const shownPullRequestsOf = (
  seen: Seen,
): ReadonlyArray<ProjectPullRequests> =>
  filteredOf(
    valueOf(readOf(seen, 'pullRequests'))?.projects ?? NONE,
    seen.model?.text ?? '',
  );

export const accountOf = (seen: Seen) =>
  valueOf(readOf(seen, 'pullRequests'))?.projects[0]?.account ?? null;

export const pullRequestOfBranch = (seen: Seen, name: string) =>
  valueOf(readOf(seen, 'open'))?.projects[0]?.pullRequests.find(
    ({ head }) => head === name,
  );

export const worktreesOf = (seen: Seen) => {
  const all = valueOf(readOf(seen, 'uncommitted'))?.worktrees ?? NONE;
  return {
    dirty: all.filter(({ files }) => files > 0),
    clean: all.filter(({ files }) => files === 0),
  };
};

export const cleanLineOf = (names: ReadonlyArray<string>) =>
  names.length === 0
    ? null
    : names.length === 1
      ? `1 worktree has no changes: ${names[0]}`
      : `${names.length} worktrees have no changes: ${names.join(', ')}`;

export const defaultBaseOf = (seen: Seen) => {
  const refs = valueOf(readOf(seen, 'refs'));
  if (refs === undefined) return null;
  const remote = `origin/${refs.base}`;
  return refs.branches.some(({ name }) => name === remote) ? remote : refs.base;
};

export const baseOf = (seen: Seen) => {
  const base = seen.model?.base ?? { branch: null, commit: null };
  return base.branch === null
    ? { branch: defaultBaseOf(seen), commit: null }
    : base;
};

export const branchOf = (seen: Seen, side: Side) =>
  seen.model?.[side].branch ?? null;

export const refOf = (seen: Seen, side: Side) =>
  seen.model?.[side].commit ?? branchOf(seen, side);

export const compareSourceOf = (
  seen: Seen,
): Extract<Source, { readonly _tag: 'Compare' }> | null => {
  const base = refOf(seen, 'base');
  const head = refOf(seen, 'head');
  return base === null || head === null
    ? null
    : { _tag: 'Compare', base, head };
};

export const shortOf = (ref: string) =>
  /^[0-9a-f]{40}\^?$/.test(ref)
    ? ref.slice(0, 7) + (ref.endsWith('^') ? '^' : '')
    : ref;

export const compareLineOf = (seen: Seen) => {
  const base = refOf(seen, 'base');
  const head = branchOf(seen, 'head');
  if (base === null || head === null) return 'Choose a branch for Head.';
  const commit = seen.model?.head.commit ?? null;
  const read = readOf(seen, 'compared');
  const summary =
    read._tag === 'Pending'
      ? '…'
      : read._tag === 'Failure'
        ? read.error.message
        : read.value.summary;
  return `Changes on ${head}${commit === null ? '' : ` up to ${shortOf(commit)}`} since it left ${shortOf(base)}: ${summary}`;
};

export const refNamesOf = (seen: Seen) =>
  (valueOf(readOf(seen, 'refs'))?.branches ?? NONE).map(({ name }) => name);

export const commitsShownOf = (seen: Seen) =>
  valueOf(readOf(seen, 'commits'))?.commits ?? NONE;
