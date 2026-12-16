import { createHash } from 'node:crypto';
import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  contentTypeOf,
  packageHash,
  PluginPackage,
  PluginPackageJson,
} from '../index.js';

const HASH = 'a'.repeat(64);

const json = {
  name: 'todos',
  about: 'A short list of to-dos.',
  mcp: true,
  contracts: { hostApi: 1, actions: 2 },
  files: { 'server.mjs': HASH, 'ui.mjs': HASH },
};

describe('a Plugin Package', () => {
  it('reads plugin.json with the files it ships', () => {
    const read = Schema.decodeUnknownSync(PluginPackageJson)(
      JSON.stringify(json),
    );
    expect(read.files).toEqual({ 'server.mjs': HASH, 'ui.mjs': HASH });
  });

  it("reads reach 'all' and refuses any other reach", () => {
    const decode = Schema.decodeUnknownSync(PluginPackage);
    expect(decode({ ...json, reach: 'all' }).reach).toBe('all');
    expect(decode(json).reach).toBeUndefined();
    expect(() => decode({ ...json, reach: 'todos' })).toThrow();
  });

  it('refuses a name, generation or file hash it cannot trust', () => {
    const decode = Schema.decodeUnknownSync(PluginPackage);
    for (const wrong of [
      { ...json, name: 'Todos' },
      { ...json, contracts: { hostApi: 'one' } },
      { ...json, files: { 'server.mjs': 'nope' } },
    ])
      expect(() => decode(wrong)).toThrow();
  });

  it('reads each tool with its risk, and the old changes and confirm beside it, and what the Plugin asks to use', () => {
    const decode = Schema.decodeUnknownSync(PluginPackage);
    const tools = [
      {
        name: 'remove_todo',
        about: 'Removes a to-do.',
        changes: true,
        confirm: true,
        risk: 'danger',
      },
      { name: 'list', about: 'Lists.', changes: false, confirm: false },
    ];
    const permissions = { keys: ['openrouter'], agents: true, network: true };
    const read = decode({ ...json, tools, permissions });
    expect(read.tools).toEqual(tools);
    expect(read.permissions).toEqual(permissions);
    expect(decode(json).tools).toBeUndefined();
    expect(() =>
      decode({ ...json, tools: [{ ...tools[0], risk: 'scary' }] }),
    ).toThrow();
    expect(() =>
      decode({ ...json, permissions: { keys: ['Open Router'] } }),
    ).toThrow();
  });

  it('serves each file it ships with its own type', () => {
    expect(contentTypeOf('ui.mjs')).toBe('text/javascript; charset=utf-8');
    expect(contentTypeOf('ui.css')).toBe('text/css; charset=utf-8');
    expect(contentTypeOf('icon.svg')).toBe('image/svg+xml');
    expect(contentTypeOf('notes.bin')).toBe('application/octet-stream');
  });

  it('is named by the sha256 of its plugin.json', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(json));
    expect(await Effect.runPromise(packageHash(bytes))).toBe(
      createHash('sha256').update(bytes).digest('hex'),
    );
  });
});
