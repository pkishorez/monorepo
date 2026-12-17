import { Option } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  commandReply,
  isCommandEnvelope,
  makeCommand,
  matchCommand,
  matchCommandReply,
} from '../index.ts';

describe('commands', () => {
  it('keeps the frozen wire shape', () => {
    expect(makeCommand('SKIP_WAITING')).toEqual({
      __pwaToolkit: 1,
      type: 'SKIP_WAITING',
    });
    expect(commandReply.failed('x')).toEqual({
      __pwaToolkit: 1,
      type: 'FAILED',
      message: 'x',
    });
  });

  it('matches its own command', () => {
    expect(
      Option.getOrThrow(matchCommand(makeCommand('SKIP_WAITING'))).type,
    ).toBe('SKIP_WAITING');
  });

  it('ignores other traffic, unknown types and other versions', () => {
    expect(Option.isNone(matchCommand({ type: 'SKIP_WAITING' }))).toBe(true);
    expect(
      Option.isNone(matchCommand({ __pwaToolkit: 1, type: 'GET_BUILD_ID' })),
    ).toBe(true);
    expect(
      Option.isNone(matchCommand({ __pwaToolkit: 2, type: 'SKIP_WAITING' })),
    ).toBe(true);
    expect(Option.isNone(matchCommand('SKIP_WAITING'))).toBe(true);
    expect(Option.isNone(matchCommand(null))).toBe(true);
    expect(isCommandEnvelope({ __other: 1 })).toBe(false);
  });

  it('matches replies but not commands as replies', () => {
    expect(Option.isSome(matchCommandReply(commandReply.done()))).toBe(true);
    expect(Option.isSome(matchCommandReply(commandReply.failed('x')))).toBe(
      true,
    );
    expect(Option.isNone(matchCommandReply(makeCommand('SKIP_WAITING')))).toBe(
      true,
    );
  });

  it('carries the pages commands and their replies', () => {
    const cache = makeCommand({
      type: 'kabuki:pages:cache',
      paths: ['/blog/hello'],
    });
    expect(cache).toEqual({
      __pwaToolkit: 1,
      type: 'kabuki:pages:cache',
      paths: ['/blog/hello'],
    });
    expect(Option.getOrThrow(matchCommand(cache))).toEqual(cache);
    expect(
      Option.isSome(
        matchCommand(makeCommand({ type: 'kabuki:pages:drop', paths: 'all' })),
      ),
    ).toBe(true);
    expect(
      Option.isSome(matchCommand(makeCommand({ type: 'kabuki:pages:list' }))),
    ).toBe(true);
    expect(
      Option.isNone(
        matchCommand({ __pwaToolkit: 1, type: 'kabuki:pages:cache' }),
      ),
    ).toBe(true);
    expect(
      Option.getOrThrow(matchCommandReply(commandReply.cached(['/a'], ['/b']))),
    ).toMatchObject({ cached: ['/a'], failed: ['/b'] });
    expect(
      Option.getOrThrow(matchCommandReply(commandReply.kept(['/a']))),
    ).toMatchObject({ type: 'kabuki:pages:kept', paths: ['/a'] });
  });
});
