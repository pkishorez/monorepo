import { describe, expect, it } from 'vitest';
import {
  assetsOfPath,
  assetsPath,
  COMPUTER_PATH,
  KEY_EXPIRED,
  keyExpired,
  keyProtocols,
  mismatchOf,
  mismatchReason,
  PLUGIN_MISMATCH,
  pluginOfPath,
  pluginPath,
  resolveAsset,
  resolveAssets,
} from '../contract/index.js';

const HASH = 'a'.repeat(64);

describe('the Link', () => {
  it('reads a Plugin, its Instance, its Release and its door from the path, with or without a trailing slash', () => {
    expect(pluginOfPath(pluginPath('code', 'default', HASH))).toEqual({
      plugin: 'code',
      instance: 'default',
      hash: HASH,
      door: 'rpc',
    });
    expect(pluginOfPath(pluginPath('code', 'work', HASH, 'mcp'))).toEqual({
      plugin: 'code',
      instance: 'work',
      hash: HASH,
      door: 'mcp',
    });
    expect(pluginOfPath(`/plugins/code/default/${HASH}/rpc/`)).toEqual({
      plugin: 'code',
      instance: 'default',
      hash: HASH,
      door: 'rpc',
    });
  });

  it('reads no other path', () => {
    for (const path of [
      COMPUTER_PATH,
      `/code/default/${HASH}/rpc`,
      `/plugins/code/${HASH}/rpc`,
      `/plugins/code/default/${HASH}`,
      `/plugins/code/default/${HASH}/rpc/more`,
      `/plugins/code/default/${HASH}/sse`,
      `/plugins/Code/default/${HASH}/rpc`,
      `/plugins/code/Work/${HASH}/rpc`,
      `/plugins/code/default/${'a'.repeat(63)}/rpc`,
      `//plugins/code/default/${HASH}/rpc`,
      '/health',
    ])
      expect(pluginOfPath(path)).toBeNull();
  });

  it('carries the key as a subprotocol beside ke-connect', () => {
    expect(keyProtocols('k')).toEqual(['ke-connect', 'key.k']);
  });

  it('tells a mismatch and an expired key apart by how a socket closed', () => {
    expect(
      mismatchOf({ code: PLUGIN_MISMATCH, reason: mismatchReason(HASH) }),
    ).toMatchObject({
      running: HASH,
    });
    expect(mismatchOf({ code: PLUGIN_MISMATCH, reason: 'garbled' })).toEqual({
      running: null,
    });
    expect(mismatchOf({ code: 1000, reason: '' })).toBeNull();
    expect(keyExpired({ code: KEY_EXPIRED })).toBe(true);
  });

  it('keeps a mismatch reason short enough for a close frame', () => {
    expect(Buffer.byteLength(mismatchReason(HASH))).toBeLessThanOrEqual(123);
  });
});

describe('Plugin Assets', () => {
  const ref = `${assetsPath('c1', 'todos', 'default')}/photos/cat.jpg`;

  it('names a file by its Computer, Plugin and Instance, which never change', () => {
    expect(ref).toBe('/plugin-assets/c1/todos/default/photos/cat.jpg');
    expect(assetsOfPath(ref)).toEqual({
      computer: 'c1',
      plugin: 'todos',
      instance: 'default',
      file: '/photos/cat.jpg',
    });
  });

  it('reads no path without a file, or outside the prefix', () => {
    for (const path of [
      '/plugin-assets/c1/todos/default',
      '/plugin-assets/c1/todos/default/',
      '/plugin-assets/c1/todos',
      `/plugins/todos/default/${HASH}/rpc`,
      '/assets/cat.jpg',
    ])
      expect(assetsOfPath(path)).toBeNull();
  });

  it("puts the Computer's tunnel URL in front, and gives nothing while it cannot be reached", () => {
    const origins = { c1: 'https://a.trycloudflare.com/', c2: null };
    expect(resolveAsset(origins, ref)).toBe(
      'https://a.trycloudflare.com/plugin-assets/c1/todos/default/photos/cat.jpg',
    );
    expect(
      resolveAsset(origins, '/plugin-assets/c2/todos/default/a.png'),
    ).toBeNull();
    expect(
      resolveAsset(origins, '/plugin-assets/c3/todos/default/a.png'),
    ).toBeNull();
    expect(resolveAsset(origins, './assets/a.png')).toBeNull();
  });

  it('resolves every reference inside a text and leaves the rest as it was', () => {
    const origins = { c1: 'https://a.trycloudflare.com' };
    expect(
      resolveAssets(
        origins,
        `See ![cat](${ref}) and (/plugin-assets/c9/todos/default/x.mp4).`,
      ),
    ).toBe(
      'See ![cat](https://a.trycloudflare.com/plugin-assets/c1/todos/default/photos/cat.jpg) and (/plugin-assets/c9/todos/default/x.mp4).',
    );
  });
});
