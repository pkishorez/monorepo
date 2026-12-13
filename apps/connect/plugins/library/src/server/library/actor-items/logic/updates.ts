import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { sameLink } from '../../../../links.ts';
import type { Row } from '../../services/shelf/contract/index.ts';
import { type ItemsShape, NOTHING, needsOf } from './shared/index.ts';

type Model = InstanceOf<typeof ItemsShape>['model'];

type Lanes = Pick<Model, 'downloads' | 'reads' | 'trims'>;

type LaneName = keyof Lanes;

type Need = 'download' | 'read' | 'trim';

const LANES: ReadonlyArray<readonly [LaneName, Need, number]> = [
  ['downloads', 'download', 1],
  ['reads', 'read', 2],
  ['trims', 'trim', 1],
];

const picked = (model: Model, open: boolean): Model => {
  let next = model;
  for (const [lane, , size] of LANES) {
    if (lane === 'downloads' && !open) continue;
    const { waiting, running } = next[lane];
    const free = size - running.length;
    if (free <= 0 || waiting.length === 0) continue;
    const oldest = [...waiting].sort((a, b) => a.at - b.at).slice(0, free);
    const ids = oldest.map(({ id }) => id);
    next = {
      ...next,
      [lane]: {
        waiting: waiting.filter(({ id }) => !ids.includes(id)),
        running: [...running, ...ids],
      },
    };
  }
  return next;
};

const needing = (
  model: Model,
  id: string,
  needs: Model['needs'][string],
): Model => {
  let next: Model = { ...model, needs: { ...model.needs, [id]: needs } };
  for (const [lane, need] of LANES) {
    const at = needs[need];
    const { waiting, running } = next[lane];
    const here = running.includes(id) || waiting.some((each) => each.id === id);
    if (at === null && here) {
      next = {
        ...next,
        [lane]: {
          waiting: waiting.filter((each) => each.id !== id),
          running: running.filter((each) => each !== id),
        },
        ...(lane === 'downloads' && running.includes(id)
          ? { finished: next.finished + 1 }
          : {}),
      };
    } else if (at !== null && !here)
      next = {
        ...next,
        [lane]: { waiting: [...waiting, { id, at }], running },
      };
  }
  return next.downloads.waiting.length + next.downloads.running.length === 0
    ? { ...next, finished: 0 }
    : next;
};

const seeded = (
  model: Model,
  row: Row,
  write: 'insert' | 'update' | 'none',
  link: string,
): Model =>
  needing(
    {
      ...model,
      ids: [...model.ids, row.id],
      seeds: { ...model.seeds, [row.id]: { row, write } },
      links: { ...model.links, [link]: row.id },
    },
    row.id,
    needsOf(row),
  );

const resumed = (row: Row): Row => ({
  ...row,
  ...(row.state === 'downloading'
    ? { state: 'queued' as const, progress: 0 }
    : {}),
  ...(row.edit?.state === 'working'
    ? { edit: { ...row.edit, state: 'queued' as const } }
    : {}),
});

export const init: InitOf<typeof ItemsShape> = () => ({
  model: {
    ids: [],
    seeds: {},
    links: {},
    needs: {},
    downloads: { waiting: [], running: [] },
    reads: { waiting: [], running: [] },
    trims: { waiting: [], running: [] },
    finished: 0,
  },
  state: { _tag: 'Recovering' },
});

export const anyTime: UpdatesOf<typeof ItemsShape> = {
  Needed: ({ id, needs }, { model, state }) =>
    model.ids.includes(id)
      ? { model: picked(needing(model, id, needs), state._tag === 'Open') }
      : {},
  Removed: ({ id }, { model, state }) => {
    const { [id]: _seed, ...seeds } = model.seeds;
    const { [id]: _needs, ...needs } = model.needs;
    const gone = needing(model, id, NOTHING);
    return {
      model: picked(
        {
          ...gone,
          ids: model.ids.filter((each) => each !== id),
          seeds,
          needs,
          links: Object.fromEntries(
            Object.entries(model.links).filter(([, each]) => each !== id),
          ),
        },
        state._tag === 'Open',
      ),
    };
  },
};

const saving =
  (open: boolean) =>
  ({ row, link }: { readonly row: Row; readonly link: string }, model: Model) =>
    model.links[link] !== undefined
      ? {}
      : { model: picked(seeded(model, row, 'insert', link), open) };

export const recovering: UpdatesOf<typeof ItemsShape, 'Recovering'> = {
  Recovered: ({ rows }, { model }) => ({
    model: [...rows]
      .sort((a, b) => a.savedAt - b.savedAt)
      .reduce((next, was) => {
        const row = resumed(was);
        return seeded(
          next,
          row,
          JSON.stringify(row) === JSON.stringify(was) ? 'none' : 'update',
          sameLink(was.url),
        );
      }, model),
    state: { _tag: 'Checking' },
  }),
  Unrecovered: ({ why }) => ({ state: { _tag: 'Broken', why } }),
};

export const checking: UpdatesOf<typeof ItemsShape, 'Checking'> = {
  Checked: ({ missing }, { model }) =>
    missing.length === 0
      ? { model: picked(model, true), state: { _tag: 'Open' } }
      : { state: { _tag: 'Missing', tools: missing } },
  Unchecked: ({ why }) => ({ state: { _tag: 'Unchecked', why } }),
  Saved: (saved, { model }) => saving(false)(saved, model),
};

const waiting = {
  Again: () => ({ state: { _tag: 'Checking' } }),
  Saved: (saved, { model }) => {
    const next = saving(false)(saved, model);
    return { ...next, state: { _tag: 'Checking' } };
  },
} satisfies UpdatesOf<typeof ItemsShape, 'Missing'> &
  UpdatesOf<typeof ItemsShape, 'Unchecked'>;

export const missing: UpdatesOf<typeof ItemsShape, 'Missing'> = waiting;

export const unchecked: UpdatesOf<typeof ItemsShape, 'Unchecked'> = waiting;

export const open: UpdatesOf<typeof ItemsShape, 'Open'> = {
  Saved: (saved, { model }) => saving(true)(saved, model),
};
