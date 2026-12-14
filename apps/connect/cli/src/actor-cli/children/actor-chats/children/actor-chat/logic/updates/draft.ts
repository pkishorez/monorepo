import type {
  ChatEvent,
  ChatStatus,
} from '@kestack/connect-plugin-contract/shared';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Approval,
  type ChatShape,
  promptFor,
  statusOf,
  type Unkept,
} from '../shared/index.js';

type Data = InstanceOf<typeof ChatShape>;
export type Model = Data['model'];
export type State = Data['state'];

export interface Draft {
  readonly model: Model;
  readonly entries: ReadonlyArray<Unkept>;
}

export const draftOf = (model: Model): Draft => ({ model, entries: [] });

export const change = (draft: Draft, fields: Partial<Model>): Draft => ({
  ...draft,
  model: { ...draft.model, ...fields },
});

export const logEvent = (draft: Draft, event: ChatEvent): Draft => ({
  ...draft,
  entries: [
    ...draft.entries,
    {
      _tag: 'Event',
      event: { kind: 'chat', at: event.at, data: JSON.stringify(event) },
    },
  ],
});

export const logApproval = (draft: Draft, approval: Approval): Draft => ({
  ...draft,
  entries: [...draft.entries, { _tag: 'Approval', approval }],
});

export const eventsBefore = (draft: Draft) =>
  draft.model.events +
  draft.entries.filter((entry) => entry._tag === 'Event').length;

const rowOf = (model: Model, status: ChatStatus, at: number): Unkept => ({
  _tag: 'Row',
  edit: {
    status,
    next: model.next,
    updatedAt: at,
    ...(model.kept === null
      ? {}
      : {
          model: model.kept.model,
          session: model.kept.session,
          title: model.kept.title,
          tokens: model.kept.tokens,
          unseen: model.kept.unseen,
        }),
  },
});

const finish = (draft: Draft, row: Unkept | null): Model => {
  const entries = row === null ? draft.entries : [...draft.entries, row];
  return {
    ...draft.model,
    unkept: [...draft.model.unkept, ...entries],
    events: eventsBefore(draft),
  };
};

export const stay = (
  draft: Draft,
  state: State,
  at: number | null,
): { readonly model: Model } => ({
  model: finish(
    draft,
    at === null ? null : rowOf(draft.model, statusOf(state), at),
  ),
});

const settles = (state: State) =>
  state._tag === 'Idle' || state._tag === 'Failed';

export const become = (
  draft: Draft,
  state: State,
  at: number,
  ended = false,
) => {
  const kept = draft.model.kept;
  const unseen =
    ended && settles(state)
      ? draft.model.watching === 0
      : (kept?.unseen ?? false);
  const model: Model = {
    ...draft.model,
    kept: kept === null ? null : { ...kept, unseen, updatedAt: at },
    credential: settles(state) ? null : draft.model.credential,
  };
  const status = statusOf(state);
  return {
    model: finish({ ...draft, model }, rowOf(model, status, at)),
    state,
    emit: { _tag: 'Noticed' as const, status, unseen, at },
  };
};

export const isOwed = (approval: Approval) =>
  approval.state === 'approved' && approval.calledAt === null;

const isTold = (approval: Approval) =>
  !approval.told &&
  (approval.state === 'declined' ||
    (approval.state === 'approved' && approval.calledAt !== null));

export const nextOf = (
  draft: Draft,
  calling = true,
): { readonly draft: Draft; readonly state: State } => {
  const { approvals, next, turns } = draft.model;
  if (calling && approvals.some(isOwed))
    return { draft, state: { _tag: 'Calling' } };
  const told = approvals.filter(isTold);
  const prompt = promptFor(told, next);
  if (prompt !== null) {
    const marked = told.reduce(
      (each, approval) => logApproval(each, { ...approval, told: true }),
      change(draft, {
        approvals: approvals.map((approval) =>
          isTold(approval) ? { ...approval, told: true } : approval,
        ),
        next: null,
        turns: turns + 1,
      }),
    );
    return {
      draft: marked,
      state: { _tag: 'Running', turn: turns + 1, prompt, ending: null },
    };
  }
  return {
    draft,
    state: approvals.some((approval) => approval.state === 'waiting')
      ? { _tag: 'Waiting' }
      : { _tag: 'Idle' },
  };
};

export const answered = (
  draft: Draft,
  approval: Approval,
  approve: boolean,
  by: string | null,
  at: number,
): Draft => {
  const done: Approval = {
    ...approval,
    state: approve ? 'approved' : 'declined',
    answeredAt: at,
    by,
  };
  return logEvent(
    logApproval(
      change(draft, {
        approvals: draft.model.approvals.map((each) =>
          each.id === approval.id ? done : each,
        ),
      }),
      done,
    ),
    { _tag: 'ApprovalAnswered', approval: approval.id, approved: approve, at },
  );
};

const isOpen = (approval: Approval) =>
  approval.state === 'waiting' || isOwed(approval);

export const declined = (draft: Draft, at: number): Draft =>
  draft.model.approvals
    .filter(isOpen)
    .reduce(
      (each, approval) => answered(each, approval, false, null, at),
      draft,
    );
