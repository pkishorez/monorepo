import type { InstanceOf } from '@kestack/kabuki/types';

import {
  isWithin,
  rootRelative,
} from '../../../../server/rpc/contract/index.js';
import {
  baseOf,
  changesAt,
  changesOf,
  foldersHolding,
  shownChangesOf,
  type ProjectShape,
} from './shared/index.js';

type Data = InstanceOf<typeof ProjectShape>;

const nameIn = ({
  props,
  state,
}:
  | InstanceOf<typeof ProjectShape, 'Monorepo'>
  | InstanceOf<typeof ProjectShape, 'Package'>) =>
  props.name ?? state.workspace.name;

const devLinksOf = (
  workspace: InstanceOf<typeof ProjectShape, 'Monorepo'>['state']['workspace'],
) => {
  const pathOf = new Map(
    workspace.packages.map(({ name, path }) => [name, rootRelative(path)]),
  );
  return workspace.packages.flatMap((pkg) =>
    pkg.dependencies.flatMap(({ name, kinds }) => {
      const to = pathOf.get(name);
      return to === undefined || kinds.some((kind) => kind !== 'dev')
        ? []
        : [[rootRelative(pkg.path), to] as const];
    }),
  );
};

const awaitingChanges = (data: Data) =>
  changesAt(data) !== null &&
  changesOf(data) === null &&
  data.model.changesProblem === null;

export const treeInput = ({
  state,
}: InstanceOf<typeof ProjectShape, 'Monorepo'>) => ({
  open: foldersHolding(
    '',
    state.workspace.packages.map(({ path }) => rootRelative(path)),
  ),
});

export const treeProps = (
  data: InstanceOf<typeof ProjectShape, 'Monorepo'>,
) => {
  const { props, state } = data;
  return {
    base: '',
    name: nameIn(data),
    files: state.workspace.files,
    packages: state.workspace.packages.map(
      ({ path, name, version, check }) => ({
        path: rootRelative(path),
        name,
        ...(version === undefined ? {} : { version }),
        check,
      }),
    ),
    links: state.links,
    dev: devLinksOf(state.workspace),
    broken: state.cycles.map(([from, to]) => ({
      from,
      to,
      message: `In a Package cycle: ${from} depends on ${to}, which leads back to it.`,
    })),
    warned: [],
    excepted: [],
    doors: [],
    shown: props.shown,
    outside: props.outside,
    areas: null,
    changes: shownChangesOf(data),
    unchanged: props.unchanged,
    ignored: props.ignored,
    leavable: false,
  };
};

export const singleInput = (
  data: InstanceOf<typeof ProjectShape, 'Package'>,
) => ({
  root: data.model.root,
  path: '.',
  name: nameIn(data),
});

export const packageProps = (data: Data) => ({
  branch: data.props.branch,
  changes: shownChangesOf(data),
  unchanged: data.props.unchanged,
  ignored: data.props.ignored,
  shown: data.props.shown,
  outside: data.props.outside,
  reloads: data.props.reloads,
  leavable: data.state._tag === 'Monorepo',
});

export const isEntered = ({ props }: Data) => props.package !== null;

export const enteredKey = ({ props }: Data) => props.package ?? '';

export const enteredInput = ({
  model,
  props,
  state,
}: InstanceOf<typeof ProjectShape, 'Monorepo'>) => ({
  root: model.root,
  path: props.package ?? '.',
  name:
    state.workspace.packages.find(({ path }) => path === props.package)?.name ??
    props.package ??
    '',
});

export const opensViewer = (data: Data) => {
  const { model, props, state } = data;
  const open = model.open;
  if (open === null || open.package !== props.package) return false;
  if (state._tag !== 'Monorepo' && state._tag !== 'Package') return false;
  if (open._tag === 'File') return true;
  return !awaitingChanges(data);
};

export const viewerKey = (data: Data) => {
  const { model, props } = data;
  const changes = changesOf(data);
  return JSON.stringify([
    model.open?._tag,
    model.root,
    props.branch,
    model.open?.path,
    changes === null ? null : baseOf(data),
    changes === null,
    model.reloads,
    props.reloads,
  ]);
};

export const viewerInput = (data: Data) => {
  const { model, props } = data;
  const changes = changesOf(data);
  const base = changes === null ? null : baseOf(data);
  const open = model.open;
  if (open?._tag === 'Folder')
    return {
      _tag: 'Folder' as const,
      root: model.root,
      branch: props.branch,
      base,
      path: open.path,
      title: open.path === '' ? (props.name ?? 'The project') : open.path,
      files: open.files,
      changed: (changes ?? []).filter((change) =>
        isWithin(change.path, open.path),
      ),
      areas: open.areas,
    };
  const path = open?.path ?? '';
  return {
    _tag: 'File' as const,
    root: model.root,
    branch: props.branch,
    path,
    base,
    status: changes?.find((change) => change.path === path)?.status ?? null,
  };
};
