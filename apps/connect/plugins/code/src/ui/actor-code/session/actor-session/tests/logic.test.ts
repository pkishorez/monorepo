import { describe, expect, it } from 'vitest';
import type { Message, Part } from '@kestack/ai-toolkit/projection';
import {
  arrived,
  contextOf,
  itemsOf,
  keptOf,
  questionOf,
  tallyOf,
} from '../logic/shared/index.ts';

let at = 0;

const message = (
  id: string,
  parts: ReadonlyArray<Part>,
  agent: string | null = null,
): Message => ({
  id,
  at: at++,
  agent,
  role: 'assistant',
  parts,
});

const prompt = (id: string, text: string) =>
  message(id, [{ type: 'prompt', text, images: [], steered: false }]);

const read = (id: string): Part => ({
  type: 'tool',
  id,
  name: 'Read',
  title: 'a.ts',
  kind: 'read',
  path: '/app/a.ts',
});

const result = (call: string, output = 'done'): Part => ({
  type: 'result',
  call,
  output,
  truncated: false,
  error: false,
});

const turn = [
  prompt('p1', 'Fix it'),
  message('r1', [{ type: 'reasoning', text: 'Look first' }]),
  message('t1', [read('c1'), read('c2')]),
  message('u1', [result('c1'), result('c2')]),
  message('a1', [
    {
      type: 'tool',
      id: 'c3',
      name: 'Task',
      title: 'Find callers',
      kind: 'agent',
      prompt: 'Find them',
      agent: 'c3',
    },
  ]),
  message('s1', [{ type: 'text', text: 'Searching' }], 'c3'),
  message('u2', [result('c3', 'Two callers')]),
  message('x1', [{ type: 'text', text: 'Fixed.' }]),
  message('e1', [
    { type: 'end', status: 'completed' },
    { type: 'context', used: 50, size: 100 },
  ]),
];

describe('the transcript items', () => {
  it('folds a run of work into one item, its results and sub-agents linked', () => {
    const items = itemsOf(turn, {});
    expect(items.map(({ kind }) => kind)).toEqual([
      'prompt',
      'work',
      'text',
      'end',
    ]);
    const work = items[1]!;
    if (work.kind !== 'work') throw new Error('not work');
    expect(work.key).toBe('work:x1:0');
    expect(work.steps.map(({ kind }) => kind)).toEqual([
      'thought',
      'call',
      'call',
      'call',
    ]);
    const agent = work.steps[3]!;
    if (agent.kind !== 'call') throw new Error('not a call');
    expect(agent.call.result?.output).toBe('Two callers');
    expect(agent.call.agent?.map(({ kind }) => kind)).toEqual(['text']);
    expect(tallyOf(work.steps)).toBe('Read 2 files and asked one sub-agent');
    const end = items[3]!;
    expect(end.kind === 'end' && end.answer).toBe('Fixed.');
  });

  it('keeps every item that did not change, so only the last is drawn again', () => {
    const before = itemsOf(turn.slice(0, 4), {});
    const chunk = message('k1', [
      { type: 'chunk', channel: 'text', text: 'Fix' },
    ]);
    const next = itemsOf([...turn.slice(0, 4), chunk], {}, before);
    expect(next[0]).toBe(before[0]);
    const grown = itemsOf(
      [
        ...turn.slice(0, 4),
        message('k1', [{ type: 'chunk', channel: 'text', text: 'Fixed' }]),
      ],
      {},
      next,
    );
    expect(grown.slice(0, -1)).toEqual(next.slice(0, -1));
    grown.slice(0, -1).forEach((item, index) => expect(item).toBe(next[index]));
    expect(grown.at(-1)).not.toBe(next.at(-1));
  });

  it('reads a cut output whole once loaded', () => {
    const whole = message('u1', [result('c1', 'all of it'), result('c2')]);
    const items = itemsOf(turn, { u1: whole });
    const work = items[1]!;
    const step = work.kind === 'work' ? work.steps[1] : undefined;
    expect(step?.kind === 'call' && step.call.result?.output).toBe('all of it');
  });
});

describe('the window', () => {
  it('joins streamed chunks as they arrive, and skips what it has', () => {
    const window = { messages: turn.slice(0, 2), older: null, newest: 'r1' };
    const one = arrived(
      window,
      [message('k1', [{ type: 'chunk', channel: 'text', text: 'Fi' }])],
      'k1',
    );
    const two = arrived(
      one,
      [
        message('k2', [{ type: 'chunk', channel: 'text', text: 'xed' }]),
        message('r1', [{ type: 'reasoning', text: 'again' }]),
      ],
      'k2',
    );
    expect(two.newest).toBe('k2');
    expect(two.messages.map(({ id }) => id)).toEqual(['p1', 'r1', 'k1']);
    const last = two.messages.at(-1)!.parts[0]!;
    expect(last.type === 'chunk' && last.text).toBe('Fixed');
    expect(two.messages[0]).toBe(window.messages[0]);
  });

  it('keeps the last hundred Messages of a long window, older from the first kept', () => {
    const messages = Array.from({ length: 150 }, (_, n) =>
      prompt(`m${n}`, `${n}`),
    );
    const kept = keptOf({ messages, older: 'm-1', newest: 'm149' });
    expect(kept.messages).toHaveLength(100);
    expect(kept.older).toBe('m50');
    expect(kept.newest).toBe('m149');
  });

  it('finds the open question and the last context', () => {
    const asked = message('q1', [
      {
        type: 'question',
        request: 'req',
        kind: 'approval',
        title: 'Allow Bash?',
        items: [],
      },
    ]);
    expect(questionOf([...turn, asked], ['req'])?.title).toBe('Allow Bash?');
    expect(questionOf([...turn, asked], [])).toBeNull();
    expect(contextOf(turn)).toEqual({ type: 'context', used: 50, size: 100 });
  });
});
