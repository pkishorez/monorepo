import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Row } from '../../../../services/shelf/contract/index.ts';
import { NOTHING, needsOf, sameNeeds } from '../../../logic/shared/index.ts';
import { type ItemShape, wantsTrim } from './shared/index.ts';

type Held = InstanceOf<typeof ItemShape>;

type State = Held['state'];

const stateOf = (row: Row): State => {
  switch (row.state) {
    case 'queued':
      return { _tag: 'Queued' };
    case 'downloading':
      return { _tag: 'Downloading', progress: row.progress };
    case 'ready':
      return { _tag: 'Ready' };
    case 'failed':
      return { _tag: 'Failed', why: row.error ?? 'It failed.' };
  }
  return { _tag: 'Queued' };
};

const settled = (row: Row): Row => {
  const { edit } = row;
  if (edit?.state !== 'queued' || row.state === 'ready') return row;
  if (row.state === 'failed')
    return {
      ...row,
      edit: { ...edit, state: 'failed', error: 'The download failed.' },
    };
  return edit.step === 'waiting'
    ? row
    : { ...row, edit: { ...edit, step: 'waiting' } };
};

const needsIn = (row: Row, state: State) =>
  state._tag === 'Arranging' ||
  state._tag === 'Removing' ||
  state._tag === 'Gone'
    ? NOTHING
    : needsOf(row);

const moved = (
  { model, state }: Pick<Held, 'model' | 'state'>,
  next: Row,
  to?: State,
) => {
  const row = settled(next);
  const after = to ?? stateOf(row);
  const needs = needsIn(row, after);
  return {
    model: { row },
    state: after,
    ...(sameNeeds(needsIn(model.row, state), needs)
      ? {}
      : { emit: { _tag: 'Needed' as const, needs } }),
  };
};

const resumedAfter = (held: Pick<Held, 'model' | 'state'>, row: Row) => {
  const [next, ...asked] = held.model.asked;
  return next === undefined
    ? moved(held, row)
    : {
        ...moved(held, row, { _tag: 'Arranging', ticket: next }),
        model: { row: settled(row), asked },
      };
};

export const init: InitOf<typeof ItemShape> = ({ row, write }) => ({
  model: { row, write, asked: [] },
  state: stateOf(row),
});

export const everywhere: UpdatesOf<typeof ItemShape> = {
  Placed: (placed, held) =>
    moved(held, { ...held.model.row, ...placed }, held.state),
  Filed: ({ folder }, held) =>
    moved(held, { ...held.model.row, folder }, held.state),
  Watched: ({ watched }, held) =>
    moved(held, { ...held.model.row, watched }, held.state),
  RemoveAsked: (_, held) =>
    held.state._tag === 'Removing' || held.state._tag === 'Gone'
      ? {}
      : moved(held, held.model.row, { _tag: 'Removing' }),
};

const asking = {
  ArrangeAsked: ({ ticket }, held) =>
    moved(held, held.model.row, { _tag: 'Arranging', ticket }),
} satisfies UpdatesOf<typeof ItemShape, 'Queued'> &
  UpdatesOf<typeof ItemShape, 'Downloading'> &
  UpdatesOf<typeof ItemShape, 'Ready'> &
  UpdatesOf<typeof ItemShape, 'Trimming'> &
  UpdatesOf<typeof ItemShape, 'Failed'>;

const ended = {
  Downloaded: ({ file, size, readyAt }, held) =>
    moved(held, {
      ...held.model.row,
      state: 'ready',
      progress: 1,
      file,
      size,
      readyAt,
    }),
  DownloadFailed: ({ why }, held) =>
    moved(held, {
      ...held.model.row,
      state: 'failed',
      progress: 0,
      error: why,
    }),
} satisfies UpdatesOf<typeof ItemShape, 'Queued'> &
  UpdatesOf<typeof ItemShape, 'Downloading'>;

export const queued: UpdatesOf<typeof ItemShape, 'Queued'> = {
  ...asking,
  ...ended,
  DownloadStarted: (_, held) =>
    moved(held, {
      ...held.model.row,
      state: 'downloading',
      progress: 0,
      error: null,
    }),
  Known: ({ change }, held) =>
    moved(held, { ...held.model.row, ...change }, held.state),
  ReadEnded: ({ change }, held) =>
    moved(held, { ...held.model.row, ...change }),
};

export const downloading: UpdatesOf<typeof ItemShape, 'Downloading'> = {
  ...asking,
  Described: ({ change }, held) =>
    moved(held, { ...held.model.row, ...change }, held.state),
  Progressed: ({ progress }, held) =>
    moved(held, { ...held.model.row, progress }),
  ...ended,
};

export const ready: UpdatesOf<typeof ItemShape, 'Ready'> = {
  ...asking,
  TrimStarted: ({ trim }, held) =>
    wantsTrim(held.model.row)
      ? moved(held, held.model.row, { _tag: 'Trimming', trim })
      : {},
};

export const trimming: UpdatesOf<typeof ItemShape, 'Trimming'> = {
  ...asking,
  TrimStepped: ({ trim, change }, held) => {
    const { edit } = held.model.row;
    return held.state.trim !== trim || edit === null
      ? {}
      : moved(
          held,
          { ...held.model.row, edit: { ...edit, ...change } },
          held.state,
        );
  },
  TrimEnded: ({ trim, change }, held) =>
    held.state.trim !== trim
      ? {}
      : moved(held, { ...held.model.row, ...change }),
};

export const failed: UpdatesOf<typeof ItemShape, 'Failed'> = asking;

export const arranging: UpdatesOf<typeof ItemShape, 'Arranging'> = {
  ArrangeAsked: ({ ticket }, { model }) => ({
    model: { asked: [...model.asked, ticket] },
  }),
  Arranged: ({ ticket, row }, held) => {
    if (held.state.ticket !== ticket) return {};
    const { next, folder, placedAt, watched } = held.model.row;
    return resumedAfter(held, { ...row, next, folder, placedAt, watched });
  },
  ArrangeDropped: ({ ticket }, held) =>
    held.state.ticket === ticket
      ? resumedAfter(held, held.model.row)
      : {
          model: { asked: held.model.asked.filter((each) => each !== ticket) },
        },
};

export const removing: UpdatesOf<typeof ItemShape, 'Removing'> = {
  Forgotten: () => ({ state: { _tag: 'Gone' }, emit: { _tag: 'Removed' } }),
};
