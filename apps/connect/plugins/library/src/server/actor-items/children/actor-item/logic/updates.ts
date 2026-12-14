import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Row } from '../../../../services/shelf/contract/index.ts';
import { NOTHING, needsOf, sameNeeds } from '../../../logic/shared/index.ts';
import { type ItemShape, stopping, wantsTrim } from './shared/index.ts';

type Held = InstanceOf<typeof ItemShape>;

type State = Held['state'];

type Pending = Held['model']['asked'][number];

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
  const { asked } = held.model;
  const [next, ...rest] = asked;
  if (next === undefined || next._tag === 'Share') return moved(held, row);
  if (asked.some((pending) => pending._tag === 'Remove'))
    return {
      ...moved(held, row, { _tag: 'Removing' }),
      model: { row: settled(row), asked: [] },
    };
  return next._tag === 'Arrange'
    ? {
        ...moved(held, row, {
          _tag: 'Arranging',
          ticket: next.ticket,
          asked: next.asked,
        }),
        model: { row: settled(row), asked: rest },
      }
    : moved(held, row);
};

const waiting = (held: Pick<Held, 'model'>, pending: Pending) =>
  pending._tag === 'Remove' &&
  held.model.asked.some((each) => each._tag === 'Remove')
    ? {}
    : { model: { asked: [...held.model.asked, pending] } };

const REMOVE = { _tag: 'Remove' } as const;

type Ending = Held['model']['ended'][number];

const ENDINGS_KEPT = 8;

const endings = (held: Pick<Held, 'model'>, ending: Ending) => [
  ...held.model.ended.slice(1 - ENDINGS_KEPT),
  ending,
];

const endedAs = <U extends { readonly model: object }>(
  held: Pick<Held, 'model'>,
  next: U,
  ending: Ending,
) => ({ ...next, model: { ...next.model, ended: endings(held, ending) } });

export const init: InitOf<typeof ItemShape> = ({ row, write }) => ({
  model: { row, write, asked: [], ended: [] },
  state: stateOf(row),
});

export const everywhere: UpdatesOf<typeof ItemShape> = {
  Placed: (placed, held) =>
    moved(held, { ...held.model.row, ...placed }, held.state),
  Filed: ({ folder }, held) =>
    moved(held, { ...held.model.row, folder }, held.state),
  Watched: ({ watched }, held) =>
    moved(held, { ...held.model.row, watched }, held.state),
};

const queueing = {
  ArrangeAsked: ({ ticket, asked }, held) =>
    waiting(held, { _tag: 'Arrange', ticket, asked }),
  RemoveAsked: (_, held) => waiting(held, REMOVE),
  ShareAsked: ({ ticket, notes }, held) =>
    waiting(held, { _tag: 'Share', ticket, notes }),
} satisfies UpdatesOf<typeof ItemShape, 'Trimming'> &
  UpdatesOf<typeof ItemShape, 'Arranging'>;

const shared = (
  { ticket, failed }: { ticket: string; failed: string | null },
  held: Held,
) => {
  const asked = held.model.asked.filter(
    (pending) => pending._tag === 'Remove' || pending.ticket !== ticket,
  );
  const ended = endings(held, { ticket, failed, row: null });
  if (held.state._tag === 'Trimming' || !stopping(asked))
    return { model: { asked, ended } };
  const next = resumedAfter(
    { ...held, model: { ...held.model, asked } },
    held.model.row,
  );
  return { ...next, model: { asked, ended, ...next.model } };
};

const asking = {
  ArrangeAsked: ({ ticket, asked }, held) =>
    held.model.asked.length === 0
      ? moved(held, held.model.row, { _tag: 'Arranging', ticket, asked })
      : waiting(held, { _tag: 'Arrange', ticket, asked }),
  RemoveAsked: (_, held) =>
    held.model.asked.length === 0
      ? moved(held, held.model.row, { _tag: 'Removing' })
      : waiting(held, REMOVE),
  ShareAsked: ({ ticket, notes }, held) =>
    waiting(held, { _tag: 'Share', ticket, notes }),
  Shared: shared,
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
    wantsTrim(held.model.row) && !stopping(held.model.asked)
      ? moved(held, held.model.row, { _tag: 'Trimming', trim })
      : {},
};

export const trimming: UpdatesOf<typeof ItemShape, 'Trimming'> = {
  ...queueing,
  Shared: shared,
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
      : moved(held, { ...held.model.row, ...change }, held.state),
  TrimStopped: ({ trim }, held) =>
    held.state.trim !== trim ? {} : resumedAfter(held, held.model.row),
};

export const failed: UpdatesOf<typeof ItemShape, 'Failed'> = asking;

export const arranging: UpdatesOf<typeof ItemShape, 'Arranging'> = {
  ...queueing,
  Arranged: ({ ticket, row }, held) => {
    if (held.state.ticket !== ticket) return {};
    const { next, folder, placedAt, watched } = held.model.row;
    const arranged = { ...row, next, folder, placedAt, watched };
    return endedAs(held, resumedAfter(held, arranged), {
      ticket,
      failed: null,
      row: arranged,
    });
  },
  ArrangeDropped: ({ ticket, why }, held) =>
    held.state.ticket === ticket
      ? endedAs(held, resumedAfter(held, held.model.row), {
          ticket,
          failed: why,
          row: null,
        })
      : {},
};

export const removing: UpdatesOf<typeof ItemShape, 'Removing'> = {
  Forgotten: () => ({ state: { _tag: 'Gone' }, emit: { _tag: 'Removed' } }),
};
