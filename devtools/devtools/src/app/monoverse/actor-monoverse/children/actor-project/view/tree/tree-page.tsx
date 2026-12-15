import { useMemo, useRef, useState, type ReactNode } from 'react';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';

import {
  isWithin,
  rootRelative,
} from '../../../../../server/rpc/contract/index.js';
import { answerOf } from '../../../../../replica/index.js';
import { Late, Problem, ReadingTree } from '../../../../view/shared/index.js';
import {
  analysedOf,
  baseOf,
  branchOf,
  buildTree,
  changeTallies,
  comparedOf,
  crumbsOf,
  exploredOf,
  findingsIn,
  focusOf,
  foldersInside,
  foldsKey,
  graphOf,
  hasStories,
  isOutermost,
  listedOf,
  nameOf,
  openIn,
  pathsWithProblems,
  selectedOf,
  statusOf,
  tiesOf,
  visibleOf,
  visibleRows,
  type ChangeStatus,
  type FolderTree,
  type Listed,
  type ProjectShape,
  type Tie,
} from '../../logic/shared/index.js';
import { Search } from '../over/search.js';
import { withoutScope } from '../shared/index.js';
import { ComparedBar, Nothing, baseLabel } from './compared.js';
import { Crumbs } from './crumbs.js';
import type { RowActions } from './row-menu.js';
import { Top } from './top.js';
import { Tree } from './tree.js';
import './tree.css';

type Self = ViewPropsOf<typeof ProjectShape>;
type Data = InstanceOf<typeof ProjectShape>;

const none: ReadonlyMap<string, never> = new Map<string, never>();
const noPaths: ReadonlySet<string> = new Set();

const isFor = (problem: object | null, reason: 'missing' | 'not-git') =>
  problem !== null && 'reason' in problem && problem.reason === reason;

const labelsOf = (data: Data): ReadonlyMap<string, string> =>
  new Map(
    analysedOf(data)?.workspace.packages.map(({ path, name }) => [
      rootRelative(path),
      withoutScope(name),
    ]),
  );

const useRead = (self: Self) => {
  const { analysis, contents, changes } = self.data;
  const { mode, package: path } = self.props;
  const { listed, tree } = useMemo((): {
    readonly listed: Listed | null;
    readonly tree: FolderTree | null;
  } => {
    const listed = listedOf(self);
    return {
      listed,
      tree:
        listed === null
          ? null
          : buildTree(listed.base, listed.leaves, labelsOf(self)),
    };
  }, [analysis.value, contents.value, changes.value, mode, path]);
  const { graph, problems } = useMemo(() => {
    const graph = graphOf(self);
    return {
      graph,
      problems: graph === null ? noPaths : pathsWithProblems(graph),
    };
  }, [analysis.value, contents.value, path]);
  return { listed, tree, graph, problems };
};

const statusesIn = (data: Data): ReadonlyMap<string, ChangeStatus> =>
  data.props.mode === 'changes'
    ? new Map(
        [...changeTallies(comparedOf(data).value?.files ?? [])].map(
          ([path, tally]) => [path, statusOf(tally)],
        ),
      )
    : none;

const useArrival = (page: string, at: string) => {
  const [shown, setShown] = useState({ page, at, from: null as string | null });
  if (shown.page === page && shown.at === at) return shown.from;
  const from =
    shown.page !== page && shown.at === at
      ? '0px'
      : isWithin(at, shown.at)
        ? '24px'
        : '-24px';
  setShown({ page, at, from });
  return from;
};

export function TreePage({ self }: { readonly self: Self }) {
  const { model, props, data, send } = self;
  const { mode } = props;
  const name = props.name ?? nameOf(model.root);
  const { listed, tree, graph, problems } = useRead(self);
  const compared = comparedOf(self);
  const at = focusOf(self) ?? baseOf(self);
  const from = tree?.nodes.get(at) ?? null;
  const open = new Set(listed === null ? [] : openIn(self, listed));
  const opened = [...open].sort().join('\0');
  const rows = useMemo(
    () => (from === null ? [] : visibleRows(from, (path) => open.has(path))),
    [from, opened],
  );
  const folders = useMemo(
    () => (from === null ? [] : foldersInside(from)),
    [from],
  );
  const isOpen = (path: string) => open.has(path);
  const rowOf = (path: string) =>
    tree === null ? undefined : visibleOf(tree, at, isOpen, path);
  const selected = selectedOf(self);
  const selectedRow = selected === null ? null : (rowOf(selected) ?? null);
  const ties = useMemo((): ReadonlyMap<string, Tie> => {
    const explored = exploredOf(self);
    if (
      explored === null ||
      selectedRow === null ||
      !isWithin(explored.centre, selectedRow)
    )
      return none;
    return tiesOf(explored.graph, explored.centre, (path) =>
      mode === 'changes' && !tree?.nodes.has(path) ? undefined : rowOf(path),
    );
  }, [
    data.analysis.value,
    data.contents.value,
    mode,
    props.package,
    selected,
    at,
    tree,
    opened,
  ]);
  const statuses = useMemo(() => statusesIn(self), [data.changes.value, mode]);
  const actions = useMemo(
    (): RowActions => ({
      tap: (path) => send({ _tag: 'RowTapped', path }),
      select: (path) => send({ _tag: 'Selected', path }),
      toggle: (path) => send({ _tag: 'FolderToggled', path }),
      toggleEverything: (path) => send({ _tag: 'EverythingToggled', path }),
      showAlone: (path) => send({ _tag: 'ShownAlone', path }),
      connections: (path) => send({ _tag: 'ConnectionsAsked', path }),
      copy: (path) => void navigator.clipboard.writeText(path),
    }),
    [send],
  );
  const offsets = useRef(new Map<string, number>());
  const page = `${foldsKey(mode, baseOf(self))} ${at}`;
  const arrives = useArrival(page, at);
  const retry = (
    <Button onClick={() => send({ _tag: 'Retried' })}>Try again</Button>
  );
  const within = rootRelative(props.package ?? '');
  const changed =
    compared.value?.files.filter(({ path }) => isWithin(path, within)).length ??
    0;
  const base = props.base ?? compared.value?.base ?? null;
  const compare = () => send({ _tag: 'PickingChosen', of: 'base' });

  const inside = (): ReactNode => {
    const analysis = answerOf(data.analysis);
    const contents = answerOf(data.contents);
    if (analysis.value === null) {
      if (analysis.problem === null)
        return (
          <Late>
            <ReadingTree what={`Reading ${name}`} />
          </Late>
        );
      const missing = isFor(analysis.problem, 'missing');
      return (
        <Problem
          title={
            missing ? 'The folder is gone' : 'This project could not be read'
          }
          problem={analysis.problem.message}
        >
          {missing ? (
            <Button variant="secondary" onClick={() => send({ _tag: 'Left' })}>
              See your projects
            </Button>
          ) : null}
          {retry}
        </Problem>
      );
    }
    if (mode === 'changes') {
      if (isFor(compared.problem, 'not-git'))
        return (
          <Nothing title="Not in git">
            This folder is not in git, so there is nothing to compare it with.
          </Nothing>
        );
      if (compared.value === null)
        return compared.problem === null ? (
          <Late>
            <ReadingTree what="Looking for changes" />
          </Late>
        ) : (
          <Problem
            title="Its changes could not be read"
            problem={compared.problem.message}
          >
            {retry}
          </Problem>
        );
      if (compared.value.blocked !== null)
        return (
          <Nothing
            title="Nothing to compare with"
            action={{ label: 'Choose another branch', go: compare }}
          >
            {compared.value.blocked}
          </Nothing>
        );
      if (rows.length === 0)
        return (
          <Nothing title="Nothing changed">
            {at === '' ? name : nameOf(at)} is the same as{' '}
            {baseLabel(compared.value.base ?? '')}.
          </Nothing>
        );
    } else if (
      props.package !== null &&
      contents.value === null &&
      contents.problem !== null
    )
      return (
        <Problem
          title="This package could not be read"
          problem={contents.problem.message}
        >
          {retry}
        </Problem>
      );
    return (
      <div
        key={page}
        className={arrives === null ? 'h-full' : 'tree-arrives h-full'}
        style={{ ['--tree-from' as string]: arrives ?? 0 }}
      >
        <Tree
          rows={rows}
          isOpen={isOpen}
          selected={selectedRow}
          ties={ties}
          tinted={mode === 'explore'}
          statuses={statuses}
          problems={mode === 'changes' ? noPaths : problems}
          offset={{
            read: () => offsets.current.get(page) ?? 0,
            keep: (top) => offsets.current.set(page, top),
          }}
          actions={actions}
        />
      </div>
    );
  };
  const entering =
    mode !== 'changes' &&
    props.package !== null &&
    answerOf(data.contents).waiting &&
    analysedOf(self) !== null;

  return (
    <section
      aria-label={name}
      className="flex h-full min-h-0 flex-col bg-background"
    >
      <Top
        name={name}
        back={isOutermost(self) ? 'Back to your projects' : 'One step out'}
        branch={branchOf(self)}
        mode={mode}
        changed={changed}
        problems={graph === null ? 0 : findingsIn(graph, '').problems.length}
        pictures={hasStories(self)}
        onBack={() => send({ _tag: 'Left' })}
        onBranch={() => send({ _tag: 'PickingChosen', of: 'branch' })}
        onMode={(next) => send({ _tag: 'ModeChosen', mode: next })}
        onOver={(over) => send({ _tag: 'OverChosen', over })}
        onPictures={() => send({ _tag: 'ShotsAsked' })}
        onReread={() => send({ _tag: 'Retried' })}
      />
      <Crumbs
        project={name}
        crumbs={crumbsOf(self)}
        folding={
          folders.length === 0 ? null : folders.some(isOpen) ? 'fold' : 'open'
        }
        onChoose={(path) => send({ _tag: 'CrumbChosen', path })}
        onFold={() => send({ _tag: 'EverythingToggled', path: '' })}
      />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {inside()}
        {entering ? (
          <Late key={props.package}>
            <ReadingTree what={`Reading ${props.package}`} />
          </Late>
        ) : null}
      </div>
      {mode === 'changes' && compared.problem === null ? (
        <ComparedBar
          base={base}
          looking={compared.value === null}
          onChoose={compare}
        />
      ) : null}
      {model.over === 'Search' && tree !== null ? (
        <Search
          tree={tree}
          query={model.query}
          onSearch={(query) => send({ _tag: 'Searched', query })}
          onPick={(path) => send({ _tag: 'Picked', path })}
          onClose={() => send({ _tag: 'OverChosen', over: null })}
        />
      ) : null}
    </section>
  );
}
