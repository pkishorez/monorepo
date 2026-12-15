import type { InstanceOf } from '@kestack/kabuki/types';

import {
  isWithin,
  rootRelative,
} from '../../../../../../server/rpc/contract/index.js';
import type { PackageContents } from '../../../../../../server/rpc/project/contract/index.js';
import { answerOf, type Analysed } from '../../../../../../replica/index.js';
import type { ProjectShape, Side } from '../shape/index.js';
import { foldersHolding } from './folders.js';
import type { Leaf } from './folder-tree.js';
import {
  packageGraph,
  packageHolding,
  repoGraph,
  type Graph,
} from './graph.js';
import { ancestorsOf } from './paths.js';

export type Held = Pick<
  InstanceOf<typeof ProjectShape>,
  'model' | 'props' | 'data'
>;

export const analysedOf = ({ data }: Pick<Held, 'data'>): Analysed | null =>
  answerOf(data.analysis).value;

export const contentsOf = (
  held: Pick<Held, 'data' | 'props'>,
): PackageContents | null =>
  held.props.package === null
    ? (analysedOf(held)?.only ?? null)
    : answerOf(held.data.contents).value;

export const comparedOf = ({ data }: Pick<Held, 'data'>) =>
  answerOf(data.changes);

export const branchOf = ({
  data,
  props,
}: Pick<Held, 'data' | 'props'>): string | null =>
  props.branch ?? answerOf(data.branches).value?.current ?? null;

export const graphOf = (held: Pick<Held, 'data' | 'props'>): Graph | null => {
  const contents = contentsOf(held);
  if (contents !== null) return packageGraph(contents);
  const analysed = analysedOf(held);
  return analysed === null ? null : repoGraph(analysed);
};

export interface Listed {
  readonly base: string;
  readonly leaves: ReadonlyArray<Leaf>;
  readonly home: ReadonlyArray<string>;
}

const asFile = (path: string): Leaf => ({ path, kind: 'file' });

const listedIn = (graph: Graph): Listed => ({
  base: graph.base,
  leaves: [
    ...graph.files.map(asFile),
    ...graph.packages.map(({ path }): Leaf => ({ path, kind: 'package' })),
  ],
  home: [
    ...new Set([
      ...foldersHolding(graph.base, graph.areas),
      ...(graph.packages.length > 0
        ? []
        : graph.areas.filter((area) => area !== graph.base)),
    ]),
  ],
});

const changedIn = (
  base: string,
  changes: ReadonlyArray<{ readonly path: string }>,
): Listed => {
  const paths = changes.map(({ path }) => path);
  return {
    base,
    leaves: paths.map(asFile),
    home: foldersHolding(base, paths),
  };
};

export const listedOf = (held: Held): Listed | null => {
  const { props } = held;
  if (props.mode === 'changes')
    return changedIn(
      rootRelative(props.package ?? ''),
      comparedOf(held).value?.files ?? [],
    );
  const graph = graphOf(held);
  return graph === null ? null : listedIn(graph);
};

export const foldsKey = (mode: Held['props']['mode'], base: string): string =>
  `${mode === 'changes' ? 'changes' : 'files'} ${base}`;

export const openIn = (
  { model, props }: Pick<Held, 'model' | 'props'>,
  { base, home }: Listed,
): ReadonlyArray<string> => model.folds[foldsKey(props.mode, base)] ?? home;

export const selectedOf = ({
  model,
  props,
}: Pick<Held, 'model' | 'props'>): string | null => props.file ?? model.folder;

const STORIES = /(^|\/)actor-[^/]+\/stories\/index\.tsx?$/;

export const hasStories = (held: Held): boolean =>
  contentsOf(held)?.files.some((path) => STORIES.test(path)) ?? false;

export interface Crumb {
  readonly path: string;
  readonly package: boolean;
}

export const baseOf = (held: Pick<Held, 'data' | 'props'>): string =>
  held.props.mode === 'changes'
    ? rootRelative(held.props.package ?? '')
    : (contentsOf(held)?.path ?? '');

export const focusOf = (held: Held): string | null => {
  const { focus } = held.model;
  const base = baseOf(held);
  return focus !== null && focus !== base && isWithin(focus, base)
    ? focus
    : null;
};

export const crumbsOf = (held: Held): ReadonlyArray<Crumb> => {
  const base = baseOf(held);
  const at = focusOf(held) ?? base;
  return (at === '' ? [''] : [at, ...ancestorsOf(at)])
    .toReversed()
    .map((path) => ({ path, package: path === base && path !== '' }));
};

export const isOutermost = (held: Held): boolean =>
  held.props.package === null && focusOf(held) === null;

export interface Explored {
  readonly graph: Graph;
  readonly centre: string;
}

export const exploredOf = (held: Held): Explored | null => {
  const analysed = analysedOf(held);
  if (analysed === null) return null;
  const contents = contentsOf(held);
  const wanted = selectedOf(held) ?? focusOf(held) ?? baseOf(held);
  if (
    contents !== null &&
    wanted !== contents.path &&
    isWithin(wanted, contents.path)
  )
    return { graph: packageGraph(contents), centre: wanted };
  const graph = repoGraph(analysed);
  return { graph, centre: packageHolding(graph, wanted) ?? wanted };
};

export const sideOf = ({
  model: { side },
  props: { file, shots },
}: Pick<Held, 'model' | 'props'>): Side => {
  if (side !== 'opened') return side;
  return file === null && !shots ? 'tree' : 'contents';
};

export const steppedThrough = (held: Held): ReadonlyArray<string> =>
  held.props.mode !== 'changes'
    ? []
    : (comparedOf(held).value?.files ?? [])
        .map(({ path }) => path)
        .filter((path) =>
          isWithin(path, rootRelative(held.props.package ?? '')),
        )
        .sort((one, other) => one.localeCompare(other));
