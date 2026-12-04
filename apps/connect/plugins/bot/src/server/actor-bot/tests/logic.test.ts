import { describe, expect, it } from 'vitest';
import { Snapshot } from '@kestack/kabuki';
import { DIRECTORY } from '../../tests/world.ts';
import { Bot } from '../index.ts';
import { reachOf } from '../logic/shared/index.ts';
import { titleOf } from '../logic/index.ts';

const reply = (chat: string, answer: string) => ({
  chat,
  answer,
  prompt: 'Hi',
  mcps: [],
  web: { search: false, fetch: false },
  phase: 'claimed' as const,
});

describe('the Bot’s logic', () => {
  it('titles a Chat from the first line, cut near 60 characters', () => {
    expect(titleOf('  Plan the week  \nthen more')).toBe('Plan the week');
    const long = titleOf('a'.repeat(100));
    expect(long.length).toBe(60);
    expect(long.endsWith('…')).toBe(true);
  });

  it('lets one Send claim a Chat, and keeps a second claim out until the first is answered', () => {
    const start = Snapshot.init(Bot);
    const claim = (now: typeof start, answer: string) => {
      const message = { _tag: 'Claimed', reply: reply('one', answer) };
      return Snapshot.next(Bot, now, {
        to: start.root.address,
        message,
        from: { kind: 'outside' },
        at: now.at + 1,
      }).snapshot;
    };
    const twice = claim(claim(start, 'a1'), 'a2');
    expect(twice.root.model).toMatchObject({
      replies: [{ chat: 'one', answer: 'a1', phase: 'claimed' }],
    });
  });

  it('reaches the picked Instances that can be used now, and names the others with why', () => {
    expect(
      reachOf(DIRECTORY, 'bot', [
        { computer: 'bob', plugin: 'todos', instance: 'work' },
        { computer: 'bob', plugin: 'notes', instance: 'default' },
        { computer: 'bob', plugin: 'files', instance: 'default' },
        { computer: 'gone', plugin: 'todos', instance: 'default' },
      ]),
    ).toEqual({
      computer: 'Ada-MacBook',
      mcps: [
        {
          computer: 'bob',
          computerName: "Bob's Mini",
          plugin: 'todos',
          instance: 'work',
          about: 'A short list of to-dos.',
          url: 'https://bob.example/plugins/todos/work/mcp',
          key: 'key-of-bob',
        },
      ],
      unavailable: [
        {
          computerName: "Bob's Mini",
          plugin: 'notes',
          instance: 'default',
          why: 'notes is starting',
        },
        {
          computerName: "Bob's Mini",
          plugin: 'files',
          instance: 'default',
          why: "files is no longer on Bob's Mini",
        },
        {
          computerName: 'a Computer no longer in Connect',
          plugin: 'todos',
          instance: 'default',
          why: 'that Computer is no longer in Connect',
        },
      ],
    });
  });
});
