import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';

import { isWithin } from '../../../../server/rpc/contract/index.js';
import { answerOf } from '../../../../replica/index.js';
import type { Where } from '../../../logic/shared/index.js';
import { reread } from './commands.js';
import {
  analysedOf,
  ancestorsOf,
  baseOf,
  comparedOf,
  focusOf,
  foldersAbove,
  foldersHolding,
  foldsKey,
  listedOf,
  openIn,
  packageHolding,
  repoGraph,
  steppedThrough,
  type Listed,
  type Model,
  type ProjectShape,
} from './shared/index.js';

type Data = InstanceOf<typeof ProjectShape>;

const nothing: Listed = { base: '', leaves: [], home: [] };

const moved = ({ props }: Data, change: Partial<Where>) => {
  const { package: pkg, branch, base, mode, file, shots } = props;
  const where: Where = { package: pkg, branch, base, mode, file, shots };
  const next = { ...where, ...change };
  return (Object.keys(where) as ReadonlyArray<keyof Where>).every(
    (part) => next[part] === where[part],
  )
    ? {}
    : { emit: { _tag: 'Moved' as const, ...next } };
};

const kindIn = ({ leaves }: Listed, path: string) =>
  leaves.find((leaf) => leaf.path === path)?.kind ?? 'folder';

const folded = (
  { model, props }: Data,
  { base }: Listed,
  open: Iterable<string>,
) => ({
  folds: { ...model.folds, [foldsKey(props.mode, base)]: [...new Set(open)] },
});

const selected = (
  data: Data,
  path: string,
  listed: Listed,
  model: Partial<Model>,
  where: Partial<Where> = {},
) =>
  kindIn(listed, path) === 'file'
    ? {
        model: { widened: null, ...model },
        ...moved(data, { ...where, file: path, shots: false }),
      }
    : {
        model: {
          folder: path,
          widened: null,
          ...(data.model.side === 'opened'
            ? { side: 'contents' as const }
            : {}),
          ...model,
        },
        ...moved(data, { ...where, file: null, shots: false }),
      };

const inMode = (
  data: Data,
  mode: Where['mode'],
): { readonly model: Partial<Model>; readonly where: Partial<Where> } => {
  const { props } = data;
  if (props.mode !== 'changes' || mode === 'changes')
    return { model: {}, where: { mode } };
  const focus = focusOf(data);
  const analysed = analysedOf(data);
  const entered =
    focus === null || props.package !== null || analysed === null
      ? undefined
      : packageHolding(repoGraph(analysed), focus);
  const deleted = comparedOf(data).value?.files.some(
    ({ path, status }) => path === props.file && status === 'deleted',
  );
  return {
    model:
      entered === undefined ? {} : { focus: focus === entered ? null : focus },
    where: {
      mode,
      ...(entered === undefined ? {} : { package: entered }),
      ...(deleted ? { file: null } : {}),
    },
  };
};

const outsidePackages = ({ leaves }: Listed): ReadonlyArray<string> => {
  const packages = new Set(
    leaves.flatMap(({ path, kind }) => (kind === 'package' ? [path] : [])),
  );
  return leaves.flatMap(({ path }) =>
    ancestorsOf(path).some((folder) => packages.has(folder)) ? [] : [path],
  );
};

const picked = (data: Data, path: string, model: Partial<Model>) => {
  const listed = listedOf(data) ?? nothing;
  const { base } = listed;
  if (path === base || !isWithin(path, base))
    return {
      model: { folder: path, focus: null, widened: null, ...model },
      ...moved(data, { package: null, file: null, shots: false }),
    };
  const focus = focusOf(data);
  return selected(data, path, listed, {
    ...folded(data, listed, [
      ...openIn(data, listed),
      ...foldersAbove(base, path),
    ]),
    focus:
      focus !== null && path !== focus && isWithin(path, focus) ? focus : null,
    ...model,
  });
};

const wentOut = (data: Data, path: string) => {
  const { base } = listedOf(data) ?? nothing;
  const focus = focusOf(data);
  const here = path === base || isWithin(path, base);
  return {
    model: {
      focus: path === base || path === '' ? null : path,
      folder: focus ?? base,
      widened: null,
      side: 'tree' as const,
    },
    ...moved(data, {
      file: null,
      shots: false,
      ...(here ? {} : { package: null }),
    }),
  };
};

export const init: InitOf<typeof ProjectShape> = ({ root, file, shots }) => ({
  model: {
    root,
    folder: null,
    focus: null,
    folds: {},
    side: file === null && !shots ? 'tree' : 'opened',
    widened: null,
    over: null,
    query: '',
    picking: null,
  },
});

export const updates: UpdatesOf<typeof ProjectShape> = {
  RowTapped: ({ path }, data) => {
    const listed = listedOf(data) ?? nothing;
    const kind = kindIn(listed, path);
    return selected(data, path, listed, {
      ...(kind === 'file' ? { side: 'opened' } : {}),
      ...(kind === 'folder'
        ? folded(data, listed, [...openIn(data, listed), path])
        : {}),
    });
  },
  Selected: ({ path }, data) =>
    selected(data, path, listedOf(data) ?? nothing, {}),
  FolderToggled: ({ path }, data) => {
    const listed = listedOf(data) ?? nothing;
    const open = openIn(data, listed);
    return {
      model: folded(
        data,
        listed,
        open.includes(path)
          ? open.filter((folder) => folder !== path)
          : [...open, path],
      ),
    };
  },
  EverythingToggled: ({ path }, data) => {
    const listed = listedOf(data) ?? nothing;
    const open = openIn(data, listed);
    const at = path === '' ? (focusOf(data) ?? listed.base) : path;
    const inside = foldersHolding(
      at,
      outsidePackages(listed).filter((leaf) => isWithin(leaf, at)),
    );
    const shuts =
      path === ''
        ? inside.some((folder) => open.includes(folder))
        : open.includes(path);
    return {
      model: folded(
        data,
        listed,
        shuts
          ? open.filter((folder) => folder !== path && !inside.includes(folder))
          : [...open, ...(path === '' ? [] : [path]), ...inside],
      ),
    };
  },
  ShownAlone: ({ path }, data) => {
    const entering = kindIn(listedOf(data) ?? nothing, path) === 'package';
    return {
      model: {
        folder: path,
        widened: null,
        ...(entering ? {} : { focus: path }),
      },
      ...moved(data, {
        file: null,
        shots: false,
        ...(entering ? { package: path } : {}),
      }),
    };
  },
  CrumbChosen: ({ path }, data) => wentOut(data, path),
  Left: (_, data) => {
    if (focusOf(data) !== null) return wentOut(data, baseOf(data));
    return data.props.package === null
      ? { emit: { _tag: 'Left' } }
      : wentOut(data, '');
  },
  Picked: ({ path }, data) => {
    const listed = listedOf(data) ?? nothing;
    return picked(data, path, {
      over: null,
      ...(data.model.over === null
        ? {}
        : { side: kindIn(listed, path) === 'file' ? 'opened' : 'tree' }),
    });
  },
  ConnectionsAsked: ({ path }, data) => {
    const { model, where } = inMode(data, 'explore');
    return selected(
      data,
      path,
      listedOf(data) ?? nothing,
      { ...model, side: 'contents' },
      where,
    );
  },
  ModeChosen: ({ mode }, data) => {
    const { model, where } = inMode(data, mode);
    return {
      model: { widened: null, ...model },
      ...moved(data, { ...where, shots: false }),
    };
  },
  SideChosen: ({ side }, { props }) => ({
    model: {
      side:
        side === 'contents' && (props.file !== null || props.shots)
          ? 'opened'
          : side,
    },
  }),
  Widened: ({ towards }) => ({ model: { widened: towards } }),
  OverChosen: ({ over }) => ({ model: { over, query: '' } }),
  Searched: ({ query }) => ({ model: { query } }),
  Retried: (_, { model, props }) => ({
    command: reread({
      root: model.root,
      branch: props.branch,
      base: props.base,
      package: props.package,
    }),
  }),
  PickingChosen: ({ of }, { model }) => ({
    model: {
      picking: of === null ? null : { of, query: model.picking?.query ?? '' },
    },
  }),
  BranchSearched: ({ query }, { model }) =>
    model.picking === null
      ? {}
      : { model: { picking: { ...model.picking, query } } },
  BranchChosen: ({ branch }, data) => ({
    model: { picking: null },
    ...moved(data, {
      branch:
        branch === answerOf(data.data.branches).value?.current ? null : branch,
    }),
  }),
  BaseChosen: ({ base }, data) => ({
    model: { picking: null },
    ...moved(data, { base, mode: 'changes' }),
  }),
  Stepped: ({ by }, data) => {
    const files = steppedThrough(data);
    const at = files.indexOf(data.props.file ?? '');
    const next = at === -1 ? undefined : files[at + by];
    return next === undefined ? {} : picked(data, next, {});
  },
  ShotsAsked: (_, data) => ({
    model: { side: 'opened' },
    ...moved(data, { shots: true, file: null }),
  }),
  ShotsLeft: (_, data) => ({
    model: { side: 'tree' },
    ...moved(data, { shots: false }),
  }),
};
