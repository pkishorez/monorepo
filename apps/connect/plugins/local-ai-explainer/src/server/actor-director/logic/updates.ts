import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import type { CatalogItem, Entry } from '../../../actions.ts';
import type { DirectorShape } from './shared/index.ts';

type Model = InstanceOf<typeof DirectorShape>['model'];

const picked = (model: Model, open: boolean) => {
  if (!open || model.turn !== null) return model;
  const next = [...model.waiting].sort((a, b) => a.at - b.at)[0];
  return next === undefined ? model : { ...model, turn: next.id };
};

const resumed = (row: CatalogItem): CatalogItem =>
  row.state === 'working'
    ? { ...row, state: 'queued', progress: 'Resuming' }
    : row;

export const init: InitOf<typeof DirectorShape> = () => ({
  model: { ids: [], seeds: {}, waiting: [], turn: null, entries: [] },
  state: { _tag: 'Recovering' },
});

const logged = (entries: ReadonlyArray<Entry>, entry: Entry) => [
  ...entries.filter((each) => each.id !== entry.id),
  entry,
];

export const anyTime: UpdatesOf<typeof DirectorShape> = {
  Logged: ({ entry }, { model }) => ({
    model: { entries: logged(model.entries, entry) },
  }),
  Created: ({ row }, { model, state }) =>
    model.ids.includes(row.id)
      ? {}
      : {
          model: picked(
            {
              ...model,
              ids: [row.id, ...model.ids],
              seeds: { ...model.seeds, [row.id]: { row, write: 'insert' } },
              waiting: [...model.waiting, { id: row.id, at: row.createdAt }],
            },
            state._tag === 'Open',
          ),
        },
  Needed: ({ id, at }, { model, state }) =>
    model.waiting.some((each) => each.id === id)
      ? {}
      : {
          model: picked(
            { ...model, waiting: [...model.waiting, { id, at }] },
            state._tag === 'Open',
          ),
        },
  Released: ({ id }, { model, state }) => ({
    model: picked(
      {
        ...model,
        waiting: model.waiting.filter((each) => each.id !== id),
        turn: model.turn === id ? null : model.turn,
      },
      state._tag === 'Open',
    ),
  }),
};

export const recovering: UpdatesOf<typeof DirectorShape, 'Recovering'> = {
  Recovered: ({ rows, entries }, { model }) => {
    const kept = [...rows]
      .map((row) => ({ row: resumed(row), was: row }))
      .sort((a, b) => b.row.createdAt - a.row.createdAt);
    return {
      model: {
        ...model,
        ids: kept.map(({ row }) => row.id),
        seeds: Object.fromEntries(
          kept.map(({ row, was }) => [
            row.id,
            { row, write: row === was ? 'none' : 'update' } as const,
          ]),
        ),
        waiting: kept
          .filter(({ row }) => row.state === 'queued')
          .map(({ row }) => ({ id: row.id, at: row.createdAt })),
        entries: model.entries.reduce(
          logged,
          [...entries].sort((a, b) => a.at - b.at),
        ),
      },
      state: { _tag: 'Preparing' },
    };
  },
  Unrecovered: ({ why }) => ({ state: { _tag: 'Broken', why } }),
};

export const preparing: UpdatesOf<typeof DirectorShape, 'Preparing'> = {
  Prepared: (_, { model }) => ({
    model: picked(model, true),
    state: { _tag: 'Open' },
  }),
  Unprepared: ({ why }) => ({ state: { _tag: 'Retrying', why } }),
};

export const retrying: UpdatesOf<typeof DirectorShape, 'Retrying'> = {
  Again: () => ({ state: { _tag: 'Preparing' } }),
};
