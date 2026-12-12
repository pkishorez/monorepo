import { describe, expect, it } from 'vitest';
import { join, type Message } from '../index.ts';

const chunk = (
  id: string,
  text: string,
  options: { agent?: string; stream?: string } = {},
): Message => ({
  id,
  at: 0,
  agent: options.agent ?? null,
  role: 'assistant',
  parts: [
    {
      type: 'chunk',
      channel: 'text',
      text,
      ...(options.stream === undefined ? {} : { stream: options.stream }),
    },
  ],
});

const whole = (id: string, text: string, stream?: string): Message => ({
  id,
  at: 0,
  agent: null,
  role: 'assistant',
  parts: [{ type: 'text', text, ...(stream === undefined ? {} : { stream }) }],
});

describe('join', () => {
  it('joins the chunks of one stream into the first of them', () => {
    expect(join([chunk('a', 'He'), chunk('b', 'llo')])).toEqual([
      chunk('a', 'Hello'),
    ]);
  });

  it('keeps apart chunks of other agents and other streams', () => {
    const messages = [
      chunk('a', 'one', { stream: 's1' }),
      chunk('b', 'two', { stream: 's2' }),
      chunk('c', 'three', { agent: 'x', stream: 's2' }),
    ];
    expect(join(messages)).toEqual(messages);
  });

  it('drops the chunks a whole block of their stream repeats', () => {
    expect(
      join([
        chunk('a', 'Hel', { stream: 'm' }),
        chunk('b', 'more', { agent: 'x' }),
        chunk('c', 'lo', { stream: 'm' }),
        whole('d', 'Hello', 'm'),
      ]),
    ).toEqual([chunk('b', 'more', { agent: 'x' }), whole('d', 'Hello', 'm')]);
  });

  it('keeps the chunks of another stream before a whole block', () => {
    const messages = [chunk('a', 'Hi', { stream: 'n' }), whole('b', 'Yo', 'm')];
    expect(join(messages)).toEqual(messages);
  });
});
