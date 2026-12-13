import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { type ChatShape, titleOf } from '../shared/index.js';
import {
  answered,
  become,
  change,
  type Draft,
  draftOf,
  eventsBefore,
  isOwed,
  logApproval,
  logEvent,
  nextOf,
  stay,
} from './draft.js';

type Shape = typeof ChatShape;
type Data = InstanceOf<Shape>;
type Message<T extends keyof UpdatesOf<Shape>> = Parameters<
  NonNullable<UpdatesOf<Shape>[T]>
>[0];

export const INTERRUPTED =
  'ke-connect stopped while this ran. Send a message to carry on.';

export const init: InitOf<Shape> = (input) => ({
  model: {
    ...input,
    kept: null,
    next: null,
    credential: null,
    approvals: [],
    turns: 0,
    watching: 0,
    events: 0,
    written: 0,
    unkept: [],
    acked: null,
  },
  state: { _tag: 'Recovering' },
});

const failed = (draft: Draft, why: string, at: number) => {
  const logged = logEvent(draft, { _tag: 'Failed', why, at });
  if (logged.model.next === null)
    return become(logged, { _tag: 'Failed', why }, at, true);
  const { draft: next, state } = nextOf(logged);
  return become(next, state, at, true);
};

const credentialOf = (value: string | null, at: number) =>
  value === null ? {} : { credential: { value, at } };

const prompted = (
  { text, model: chosen, credential, nonce, at }: Message<'Prompted'>,
  data: Data,
  before: number,
) => {
  const kept = data.model.kept!;
  const queued =
    data.model.next === null ? text : `${data.model.next}\n\n${text}`;
  const draft = change(draftOf(data.model), {
    next: queued,
    kept: {
      ...kept,
      title: kept.title ?? titleOf(text),
      model: chosen ?? kept.model,
    },
    ...credentialOf(credential, at),
  });
  const from = eventsBefore(draft);
  return logEvent(change(draft, { acked: { nonce, from, before } }), {
    _tag: 'Prompted',
    text,
    at,
  });
};

const answer = (
  { approval, approve, credential, nonce, at }: Message<'Answered'>,
  data: Data,
): Draft | null => {
  const held = data.model.approvals.find((each) => each.id === approval);
  if (held === undefined || held.state !== 'waiting') return null;
  return answered(
    change(draftOf(data.model), credentialOf(credential, at)),
    held,
    approve,
    nonce,
    at,
  );
};

const settled = {
  Prompted: (message: Message<'Prompted'>, data: Data) => {
    const { draft, state } = nextOf(prompted(message, data, 0));
    return become(draft, state, message.at);
  },
  Answered: (message: Message<'Answered'>, data: Data) => {
    const draft = answer(message, data);
    if (draft === null) return {};
    const next = nextOf(draft);
    return become(next.draft, next.state, message.at);
  },
};

const busy = {
  Prompted: (message: Message<'Prompted'>, data: Data) =>
    stay(
      prompted(message, data, data.state._tag === 'Calling' ? 0 : 1),
      data.state,
      message.at,
    ),
  Answered: (message: Message<'Answered'>, data: Data) => {
    const draft = answer(message, data);
    return draft === null ? {} : stay(draft, data.state, message.at);
  },
};

const turning = {
  ...busy,
  CancelAsked: (
    _: Message<'CancelAsked'>,
    data: InstanceOf<Shape, 'Running'>,
  ) => ({
    state: { ...data.state, _tag: 'Cancelling' as const },
  }),
  Streamed: (
    { event, session, usage, ending }: Message<'Streamed'>,
    data: InstanceOf<Shape, 'Running' | 'Cancelling'>,
  ) => {
    const kept = data.model.kept!;
    const draft = change(
      { model: data.model, entries: [{ _tag: 'Event', event }] },
      {
        kept: {
          ...kept,
          session: session ?? kept.session,
          tokens:
            usage === null
              ? kept.tokens
              : {
                  input: kept.tokens.input + usage.input,
                  output: kept.tokens.output + usage.output,
                },
        },
      },
    );
    return {
      ...stay(
        draft,
        data.state,
        session !== null && session !== kept.session ? event.at : null,
      ),
      ...(ending === null ? {} : { state: { ...data.state, ending } }),
    };
  },
  ApprovalHeld: ({ approval }: Message<'ApprovalHeld'>, data: Data) => {
    const twin = data.model.approvals.some(
      (each) =>
        each.state === 'waiting' &&
        each.tool === approval.tool &&
        each.input === approval.input,
    );
    if (twin) return {};
    const draft = logEvent(
      logApproval(
        change(draftOf(data.model), {
          approvals: [...data.model.approvals, approval],
        }),
        approval,
      ),
      {
        _tag: 'ApprovalHeld',
        approval: approval.id,
        call: approval.call,
        action: approval.tool,
        input: JSON.parse(approval.input) as Record<string, never>,
        risk: approval.risk,
        at: approval.askedAt,
      },
    );
    return stay(draft, data.state, null);
  },
  Noted: ({ text, at }: Message<'Noted'>, data: Data) =>
    stay(
      logEvent(draftOf(data.model), { _tag: 'Noted', text, at }),
      data.state,
      null,
    ),
  TurnEnded: (
    { at }: Message<'TurnEnded'>,
    data: InstanceOf<Shape, 'Running' | 'Cancelling'>,
  ) => {
    const { state } = data;
    const kept = data.model.kept!;
    const draft = draftOf(data.model);
    const cancelled =
      state._tag === 'Cancelling' || state.ending?.status === 'cancelled';
    if (
      !cancelled &&
      (state.ending === null || state.ending.status === 'failed')
    )
      return failed(
        draft,
        state.ending?.error ??
          `${kept.model.provider} stopped before it finished.`,
        at,
      );
    const outcome = cancelled
      ? 'cancelled'
      : nextOf(draft).state._tag === 'Waiting'
        ? 'waiting'
        : 'completed';
    const next = nextOf(
      logEvent(draft, { _tag: 'Ended', outcome, tokens: kept.tokens, at }),
    );
    return become(next.draft, next.state, at, true);
  },
  TurnFailed: ({ why, at }: Message<'TurnFailed'>, data: Data) =>
    failed(draftOf(data.model), why, at),
};

export const updates: UpdatesOf<Shape> = {
  Watched: (_, { model }) => {
    const watching = { watching: model.watching + 1 };
    if (model.kept === null || !model.kept.unseen) return { model: watching };
    return {
      model: {
        ...watching,
        kept: { ...model.kept, unseen: false },
        unkept: [...model.unkept, { _tag: 'Row', edit: { unseen: false } }],
      },
    };
  },
  Unwatched: (_, { model }) => ({
    model: { watching: Math.max(model.watching - 1, 0) },
  }),
  Logged: ({ count }, { model }) => ({
    model: {
      written: model.written + count,
      unkept: model.unkept.slice(count),
    },
  }),
};

export const recoveringUpdates: UpdatesOf<Shape, 'Recovering'> = {
  Recovered: (recovered, { model }) => {
    const { kept, next, events, approvals, fresh, status, at } = recovered;
    const loaded = change(draftOf(model), { kept, next, events, approvals });
    const draft = fresh
      ? logEvent(loaded, {
          _tag: 'Started',
          chat: model.chat,
          computer: kept.computer,
          target: kept.target,
          model: kept.model,
          at: kept.startedAt,
        })
      : loaded;
    switch (status) {
      case 'running': {
        const resumes =
          next !== null ||
          approvals.some(
            (each) => isOwed(each) || (!each.told && each.state !== 'waiting'),
          );
        if (!resumes) return failed(draft, INTERRUPTED, at);
        const again = nextOf(draft);
        return become(again.draft, again.state, at);
      }
      case 'waiting':
        return become(draft, { _tag: 'Waiting' }, at);
      case 'failed':
        return become(draft, { _tag: 'Failed', why: '' }, at);
      case 'done':
        return become(draft, { _tag: 'Idle' }, at);
    }
  },
  Missing: () => ({ state: { _tag: 'Gone' }, emit: { _tag: 'Missing' } }),
};

export const idleUpdates: UpdatesOf<Shape, 'Idle'> = settled;

export const failedUpdates: UpdatesOf<Shape, 'Failed'> = settled;

export const waitingUpdates: UpdatesOf<Shape, 'Waiting'> = {
  ...settled,
  CancelAsked: ({ at }, data) => {
    const declined = data.model.approvals
      .filter((each) => each.state === 'waiting')
      .reduce(
        (draft, approval) => answered(draft, approval, false, null, at),
        draftOf(data.model),
      );
    const ended = logEvent(declined, {
      _tag: 'Ended',
      outcome: 'cancelled',
      tokens: data.model.kept!.tokens,
      at,
    });
    return become(ended, { _tag: 'Idle' }, at, true);
  },
};

export const runningUpdates: UpdatesOf<Shape, 'Running'> = turning;

export const cancellingUpdates: UpdatesOf<Shape, 'Cancelling'> = {
  ...turning,
  CancelAsked: () => ({}),
};

export const callingUpdates: UpdatesOf<Shape, 'Calling'> = {
  ...busy,
  Noted: turning.Noted,
  CallStarted: ({ approval, at }, data) => {
    const held = data.model.approvals.find((each) => each.id === approval);
    if (held === undefined) return {};
    const calling = { ...held, calledAt: at };
    return stay(
      logApproval(
        change(draftOf(data.model), {
          approvals: data.model.approvals.map((each) =>
            each.id === approval ? calling : each,
          ),
        }),
        calling,
      ),
      data.state,
      null,
    );
  },
  CallMade: ({ approval, result, failed: broke, at }, data) => {
    const held = data.model.approvals.find((each) => each.id === approval);
    if (held === undefined) return {};
    const made = { ...held, result, failed: broke };
    const draft = logEvent(
      logApproval(
        change(draftOf(data.model), {
          approvals: data.model.approvals.map((each) =>
            each.id === approval ? made : each,
          ),
        }),
        made,
      ),
      {
        _tag: 'Noted',
        text: broke
          ? `${held.tool} failed: ${result.slice(0, 200)}`
          : `Done: ${held.tool}`,
        at,
      },
    );
    return stay(draft, data.state, null);
  },
  CallsAway: ({ at }, data) => {
    const kept = data.model.kept!;
    return become(
      logEvent(draftOf(data.model), {
        _tag: 'Noted',
        text: `Waiting to reach ${data.model.plugin} on ${kept.target} to make the approved call.`,
        at,
      }),
      { _tag: 'Waiting' },
      at,
    );
  },
  CallsMade: ({ at }, data) => {
    const next = nextOf(draftOf(data.model), false);
    return become(next.draft, next.state, at);
  },
};
