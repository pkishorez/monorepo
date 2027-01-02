import { describe, expect, it } from 'vitest';
import { view, type AgentRecord, type Data } from '../index.ts';
import { messagesOf } from './check.ts';

const record = (run: string | null, data: Data): AgentRecord => ({
  type: 'record',
  session: 's',
  run,
  at: 0,
  harness: 'claude',
  version: null,
  data,
});

const begin = (run: string, prompt: string) => [
  record(run, { type: 'started', by: 'user' }),
  record(run, { type: 'prompted', prompt, images: [] }),
];

const text = (offset: number, value: string, agent: string | null = null) =>
  record('r1', {
    type: 'text',
    block: `b${agent ?? ''}`,
    channel: 'text',
    agent,
    offset,
    text: value,
  });

const end = (run: string) =>
  record(run, { type: 'ended', status: 'completed', at: `${run}-end` });

const shownBy = (records: ReadonlyArray<AgentRecord>) =>
  view(messagesOf(records));

const words = (records: ReadonlyArray<AgentRecord>) =>
  shownBy(records).items.map((item) =>
    item.type === 'text' || item.type === 'prompt' ? item.text : item.type,
  );

describe('view', () => {
  it('grows one text from its pieces', () => {
    const records = [...begin('r1', 'hi'), text(0, 'Hel'), text(3, 'lo')];
    expect(words(records.slice(0, 3))).toEqual(['hi', 'Hel']);
    expect(words(records)).toEqual(['hi', 'Hello']);
    expect(shownBy(records).running).toBe(true);
    const done = shownBy([...records, end('r1')]);
    expect(done.running).toBe(false);
    expect(done.items.at(-1)).toMatchObject({
      type: 'end',
      status: 'completed',
      fork: 'r1-end',
    });
  });

  it('keeps a queued prompt apart until its run begins', () => {
    const records = [
      ...begin('r1', 'first'),
      ...begin('r2', 'second'),
      record('r2', { type: 'queued', position: 1 }),
      text(0, 'one'),
      end('r1'),
    ];
    const waiting = shownBy(records);
    expect(words(records)).toEqual(['first', 'one', 'end']);
    expect(waiting.queued.map((queued) => queued.text)).toEqual(['second']);
    const begun = [...records, record('r2', { type: 'began' })];
    expect(words(begun)).toEqual(['first', 'one', 'end', 'second']);
    expect(shownBy(begun).queued).toEqual([]);
  });

  it('gives each agent its own thread', () => {
    const shown = shownBy([
      ...begin('r1', 'hi'),
      text(0, 'main'),
      text(0, 'below', 'a1'),
    ]);
    expect(shown.items).toHaveLength(2);
    expect(shown.agents['a1']?.items).toMatchObject([{ text: 'below' }]);
  });

  it('shows a job running after its run ended, then stopped', () => {
    const job = { id: 'j', kind: 'command', title: 'sleep 9' } as const;
    const records = [
      ...begin('r1', 'hi'),
      record('r1', { type: 'jobStarted', job }),
      end('r1'),
    ];
    expect(shownBy(records)).toMatchObject({
      running: false,
      jobs: [{ id: 'j', status: 'running' }],
    });
    expect(
      shownBy([
        ...records,
        record(null, { type: 'jobEnded', job: 'j', status: 'stopped' }),
      ]).jobs,
    ).toMatchObject([{ status: 'stopped' }]);
  });

  it('says when an agent ended, once it has', () => {
    const working = [...begin('r1', 'hi'), text(0, 'below', 'a1')];
    expect(shownBy(working).agents['a1']).not.toHaveProperty('ended');
    const over = { type: 'jobEnded', job: 'a1', status: 'completed' } as const;
    const job = { id: 'a1', kind: 'agent', title: 'Look' } as const;
    expect(
      shownBy([
        ...working,
        record('r1', { type: 'jobStarted', job }),
        { ...record(null, over), at: 4000 },
      ]).agents['a1'],
    ).toMatchObject({ status: 'completed', ended: 4000 });
  });

  it('counts an agent asked again from its new start, and keeps how each call went', () => {
    const native = (at: number, type: string, data: object): AgentRecord => ({
      ...record('r1', { type: 'raw', record: { type, data } as never }),
      harness: 'opencode',
      at,
    });
    const ask = (at: number, call: string) => [
      native(at, 'session.tool.called', {
        sessionID: 's',
        id: call,
        input: {},
      }),
      native(at + 1, 'session.tool.progress', {
        sessionID: 's',
        id: call,
        metadata: { sessionID: 'child' },
      }),
      native(at + 2, 'session.execution.started', { sessionID: 'child' }),
    ];
    const error = { message: 'No credit' };
    const first = [
      ...begin('r1', 'hi').map((one) => ({
        ...one,
        harness: 'opencode' as const,
      })),
      ...ask(10, 'c1'),
      native(20, 'session.execution.failed', { sessionID: 'child', error }),
      native(21, 'session.tool.failed', {
        sessionID: 's',
        id: 'c1',
        content: [],
        error,
      }),
    ];
    expect(shownBy(first).agents['child']).toMatchObject({
      status: 'failed',
      began: 12,
      ended: 20,
      error: 'No credit',
    });
    const again = shownBy([...first, ...ask(500, 'c2')]);
    expect(again.agents['child']).toMatchObject({
      status: 'running',
      call: 'c2',
      began: 502,
    });
    expect(again.agents['child']).not.toHaveProperty('error');
    expect(again.items).toMatchObject([
      { type: 'prompt' },
      { status: 'failed', agent: 'child', at: 10, ended: 21 },
      { status: 'running', agent: 'child', at: 500 },
    ]);
  });

  it('ends all that was left when the app stopped, at the last thing it heard', () => {
    const shown = shownBy([
      ...begin('r1', 'hi'),
      text(0, 'below', 'a1'),
      { ...text(0, 'half'), at: 4000 },
      { ...record(null, { type: 'interrupted' }), at: 9_000_000 },
    ]);
    expect(shown.running).toBe(false);
    expect(shown.items.at(-1)).toMatchObject({
      type: 'end',
      status: 'interrupted',
      at: 4000,
    });
    expect(shown.agents['a1']).toMatchObject({
      status: 'stopped',
      ended: 4000,
    });
  });
});
