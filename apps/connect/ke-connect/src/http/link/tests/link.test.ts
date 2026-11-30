import { describe, expect, it } from 'vitest';
import {
  COMPUTER_PATH,
  KEY_EXPIRED,
  keyExpired,
  keyProtocols,
  mismatchOf,
  mismatchReason,
  PLUGIN_MISMATCH,
  pluginOfPath,
  pluginPath,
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
