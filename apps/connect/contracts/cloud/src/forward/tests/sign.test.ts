import { describe, expect, it } from 'vitest';
import {
  type Forward,
  FORWARD_MAX_AGE,
  forwardPath,
  signForward,
  verifyForward,
} from '../index.js';

const KEY = 'computer-key';

const AT = 1_765_000_000_000;

const forward: Forward = {
  method: 'POST',
  plugin: 'todos',
  computer: 'c1',
  path: '/plugins/todos/rpc',
};

describe('a signed forward', () => {
  it('is accepted with the Computer Key that signed it', async () => {
    const header = await signForward(KEY, forward, AT);
    expect(await verifyForward(KEY, forward, header, AT + 1_000)).toBe(true);
  });

  it('is refused with another Computer Key', async () => {
    const header = await signForward('another-key', forward, AT);
    expect(await verifyForward(KEY, forward, header, AT)).toBe(false);
  });

  it('is refused for any other method, Plugin, Computer or path', async () => {
    const header = await signForward(KEY, forward, AT);
    for (const other of [
      { ...forward, method: 'GET' },
      { ...forward, plugin: 'notes' },
      { ...forward, computer: 'c2' },
      { ...forward, path: '/plugins/todos/files/a' },
    ])
      expect(await verifyForward(KEY, other, header, AT)).toBe(false);
  });

  it('reads the method in any case', async () => {
    const header = await signForward(KEY, forward, AT);
    expect(
      await verifyForward(KEY, { ...forward, method: 'post' }, header, AT),
    ).toBe(true);
  });

  it('is refused once older than its max age, or as far ahead', async () => {
    const header = await signForward(KEY, forward, AT);
    expect(
      await verifyForward(KEY, forward, header, AT + FORWARD_MAX_AGE),
    ).toBe(true);
    expect(
      await verifyForward(KEY, forward, header, AT + FORWARD_MAX_AGE + 1),
    ).toBe(false);
    expect(
      await verifyForward(KEY, forward, header, AT - FORWARD_MAX_AGE - 1),
    ).toBe(false);
    expect(await verifyForward(KEY, forward, header, AT + 5_000, 1_000)).toBe(
      false,
    );
  });

  it('is refused when its time is changed', async () => {
    const header = await signForward(KEY, forward, AT);
    const moved = header.replace(String(AT), String(AT + 1));
    expect(await verifyForward(KEY, forward, moved, AT)).toBe(false);
  });

  it('refuses a missing or malformed header', async () => {
    for (const header of [
      null,
      undefined,
      '',
      'nope',
      `${AT}.`,
      `x.${'a'.repeat(43)}`,
    ])
      expect(await verifyForward(KEY, forward, header, AT)).toBe(false);
  });
});

describe("a forward's path on the Computer", () => {
  it("is under the Plugin's own folder", () => {
    expect(forwardPath('todos', '/rpc')).toBe('/plugins/todos/rpc');
    expect(forwardPath('todos', 'files/a.mp4')).toBe(
      '/plugins/todos/files/a.mp4',
    );
  });
});
