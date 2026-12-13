import { describe, expect, it } from 'vitest';
import type { Approval } from '../logic/shared/index.js';
import { callingUpdates, init } from '../logic/index.js';

const approval = (id: string, fields: Partial<Approval>): Approval => ({
  id,
  call: `call-${id}`,
  tool: 'delete_items',
  input: '{"ids":[1]}',
  risk: 'danger',
  state: 'approved',
  result: null,
  failed: false,
  calledAt: null,
  told: false,
  askedAt: 1,
  answeredAt: 2,
  by: null,
  ...fields,
});

const calling = (approvals: ReadonlyArray<Approval>, next: string | null) => {
  const { model } = init({
    plugin: 'todos',
    chat: 'c1',
    computerId: 'computer-1',
    fresh: null,
  });
  return {
    model: {
      ...model,
      kept: {
        computer: 'computer-1',
        target: 'computer-2',
        model: { provider: 'claude', model: 'claude-small' },
        session: null,
        title: null,
        startedAt: 1,
        updatedAt: 1,
        tokens: { input: 0, output: 0 },
        skill: null,
        unseen: false,
      },
      approvals: [...approvals],
      next,
    },
    state: { _tag: 'Calling' as const },
    props: { local: null, off: [] },
  };
};

describe('stopping a Chat while it makes approved calls', () => {
  it('declines every call not made yet, keeps the one already sent, drops the waiting message, and ends Idle', () => {
    const data = calling(
      [
        approval('sent', { calledAt: 3 }),
        approval('owed', {}),
        approval('asked', { state: 'waiting', answeredAt: null }),
      ],
      'and then this',
    );
    const stopped = callingUpdates.CancelAsked!(
      { _tag: 'CancelAsked', at: 5 },
      data as never,
    ) as { state: { _tag: string }; model: typeof data.model };
    expect(stopped.state._tag).toBe('Idle');
    expect(stopped.model.next).toBeNull();
    expect(
      stopped.model.approvals.map(({ id, state }) => ({ id, state })),
    ).toEqual([
      { id: 'sent', state: 'approved' },
      { id: 'owed', state: 'declined' },
      { id: 'asked', state: 'declined' },
    ]);
  });
});
