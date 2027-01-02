import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { view, type AgentRecord, type Message, type Part } from '../index.ts';
import { messagesOf, throughJson } from './check.ts';

const STORED = fileURLToPath(new URL('./stored/', import.meta.url));

const storedIn = (file: string) =>
  messagesOf(
    readFileSync(`${STORED}${file}`, 'utf8')
      .trimEnd()
      .split('\n')
      .map((line) => JSON.parse(line) as AgentRecord),
  );

const expectSameAsWhole = (messages: ReadonlyArray<Message>, about: string) => {
  const whole = throughJson(messages);
  for (let end = 1; end <= messages.length; end += 1)
    expect(
      throughJson(view(messages.slice(0, end))),
      `${about}, the first ${end}`,
    ).toEqual(
      throughJson(view(whole.slice(0, end).map((one) => ({ ...one })))),
    );
};

const randomFrom = (seed: number) => {
  let now = seed;
  const below = (most: number) => {
    now = (Math.imul(now, 1664525) + 1013904223) >>> 0;
    return Math.floor((now / 2 ** 32) * most);
  };
  const one = <A>(...choices: ReadonlyArray<A>) =>
    choices[below(choices.length)]!;
  return { below, one };
};

const messagesFrom = (seed: number): ReadonlyArray<Message> => {
  const { below, one } = randomFrom(seed);
  const call = () => `call-${below(6)}`;
  const agent = () => `agent-${below(3)}`;
  const job = () => one(agent(), `job-${below(2)}`);
  const partOf = (): Part =>
    one<() => Part>(
      () => ({ type: 'start', by: 'user' }),
      () => ({ type: 'prompt', text: 'Go', images: [], steered: false }),
      () => ({ type: 'queued', position: 1 }),
      () => ({ type: 'began' }),
      () => ({
        type: 'text',
        block: `block-${below(4)}`,
        channel: 'text',
        offset: below(3),
        text: one('', 'some', 'more words'),
      }),
      () => ({
        type: 'tool',
        id: call(),
        name: 'Bash',
        title: 'ls',
        kind: 'command',
        command: 'ls',
      }),
      () => ({
        type: 'tool',
        id: call(),
        name: 'Agent',
        title: 'Look',
        kind: 'agent',
        prompt: 'Look',
        ...one({}, { agent: agent() }),
      }),
      () => ({
        type: 'result',
        call: call(),
        output: 'done',
        truncated: false,
        error: one(true, false),
        ...one({}, {}, { agent: agent() }),
      }),
      () => ({ type: 'agent', id: agent(), ...one({}, { call: call() }) }),
      () => ({
        type: 'question',
        request: `ask-${below(2)}`,
        kind: 'question',
        title: 'Which?',
        items: [],
      }),
      () => ({ type: 'answered', request: `ask-${below(2)}`, reply: null }),
      () => ({
        type: 'job',
        job: {
          id: job(),
          kind: 'agent',
          title: 'Work',
          ...one({}, { call: call() }),
        },
      }),
      () => ({ type: 'jobEnd', job: job(), status: 'completed' }),
      () => ({ type: 'plan', todos: [{ text: 'One', status: 'pending' }] }),
      () => ({ type: 'usage', usage: { input: 1, output: 2 } }),
      () => ({ type: 'end', status: one('completed', 'cancelled', 'failed') }),
      () => ({ type: 'end', status: 'completed' }),
      () => one<Part>({ type: 'interrupted' }, { type: 'notice', text: 'Hm' }),
    )();
  return Array.from({ length: 40 }, (_, index) => ({
    projection: 2,
    id: `${index}`.padStart(3, '0'),
    session: 's',
    run: one(null, 'run-1', 'run-1', 'run-2', 'run-2', 'run-3'),
    at: index,
    agent: one(null, null, null, agent()),
    parts: Array.from({ length: 1 + below(2) }, partOf),
  }));
};

describe('a chat that grows', () => {
  it.each(readdirSync(STORED))(
    'is at every Message of %s what the whole of it gives',
    (file) => expectSameAsWhole(storedIn(file), file),
  );

  it('is what the whole gives in any order: Runs that wait and cross, late results, subagents', () => {
    for (let seed = 1; seed <= 150; seed += 1)
      expectSameAsWhole(messagesFrom(seed), `seed ${seed}`);
  });

  it('keeps every item that did not change the same object', () => {
    const messages = storedIn('claude-subagent.jsonl');
    const before = view(messages.slice(0, -1));
    const after = view(messages);
    const kept = after.items.filter((item) => before.items.includes(item));
    const same = after.items.filter((item) =>
      before.items.some((one) => JSON.stringify(one) === JSON.stringify(item)),
    );
    expect(same.length).toBeGreaterThan(0);
    expect(kept).toEqual(same);
    expect(view([...messages])).toBe(after);
  });
});
