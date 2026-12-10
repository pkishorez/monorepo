import { createHash } from 'node:crypto';
import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  linkShared,
  packageHash,
  PluginPackage,
  PluginPackageJson,
  SHARED_MODULES,
  sharedIn,
  sharedSpecifier,
} from '../index.js';

const HASH = 'a'.repeat(64);

const json = {
  name: 'todos',
  about: 'A short list of to-dos.',
  mcp: true,
  minCli: '0.0.6',
  files: { 'server.mjs': HASH, 'ui.mjs': HASH },
};

describe('a Plugin Package', () => {
  it('reads plugin.json with the files it ships', () => {
    const read = Schema.decodeUnknownSync(PluginPackageJson)(
      JSON.stringify(json),
    );
    expect(read.files).toEqual({ 'server.mjs': HASH, 'ui.mjs': HASH });
  });

  it('lists the shared modules its ui.mjs leaves to the App', () => {
    const read = Schema.decodeUnknownSync(PluginPackage)({
      ...json,
      shared: ['react', 'effect', '@kestack/connect-plugin/ui'],
    });
    expect(read.shared).toEqual([
      'react',
      'effect',
      '@kestack/connect-plugin/ui',
    ]);
    for (const module of read.shared ?? [])
      expect(SHARED_MODULES).toContain(module);
  });

  it("reads reach 'all' and refuses any other reach", () => {
    const decode = Schema.decodeUnknownSync(PluginPackage);
    expect(decode({ ...json, reach: 'all' }).reach).toBe('all');
    expect(decode(json).reach).toBeUndefined();
    expect(() => decode({ ...json, reach: 'todos' })).toThrow();
  });

  it('refuses a name, version or file hash it cannot trust', () => {
    const decode = Schema.decodeUnknownSync(PluginPackage);
    for (const wrong of [
      { ...json, name: 'Todos' },
      { ...json, minCli: 'latest' },
      { ...json, files: { 'server.mjs': 'nope' } },
      { ...json, shared: ['left-pad'] },
    ])
      expect(() => decode(wrong)).toThrow();
  });

  it('links each shared module ui.mjs names to the module the App gives', () => {
    const code = [
      `import { useState as a } from "${sharedSpecifier('react')}";`,
      `import { Effect as b } from '${sharedSpecifier('effect')}';`,
      `import { x } from "connect-shared:left-pad";`,
      `const text = "react";`,
    ].join('\n');
    expect(sharedIn(code)).toEqual(['react', 'effect']);
    expect(linkShared(code, (module) => `blob:${module}`)).toBe(
      [
        'import { useState as a } from "blob:react";',
        "import { Effect as b } from 'blob:effect';",
        'import { x } from "connect-shared:left-pad";',
        'const text = "react";',
      ].join('\n'),
    );
  });

  it('is named by the sha256 of its plugin.json', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(json));
    expect(await Effect.runPromise(packageHash(bytes))).toBe(
      createHash('sha256').update(bytes).digest('hex'),
    );
  });
});
