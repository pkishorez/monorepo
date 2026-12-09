import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, folder } from '../../tests/fixtures/versions.js';
import { filesOf } from '../plugins.js';

afterEach(cleanUp);

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

const built = (server = 'export default 1;\n') => {
  const root = folder();
  const out = join(root, 'dist', 'package');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'server.mjs'), server);
  writeFileSync(join(out, 'tables.json'), '[]');
  writeFileSync(
    join(out, 'plugin.json'),
    JSON.stringify({
      name: 'diary',
      about: 'A page a day.',
      mcp: false,
      minCli: '0.0.7',
      files: { 'server.mjs': sha256(server), 'tables.json': sha256('[]') },
    }),
  );
  return { root, out };
};

const read = (at: string) => Effect.runPromise(Effect.flip(filesOf(at)));

describe('the files of an upload', () => {
  it('are the built folder’s plugin.json and every file it lists, from the folder or its Plugin', async () => {
    const { root, out } = built();
    for (const at of [out, root]) {
      const { name, files } = await Effect.runPromise(filesOf(at));
      expect(name).toBe('diary');
      expect(Object.keys(files).sort()).toEqual([
        'plugin.json',
        'server.mjs',
        'tables.json',
      ]);
    }
  });

  it('are refused before any call when the folder was never built', async () => {
    expect((await read(folder())).message).toMatch(/connect-plugin build/);
  });

  it('are refused when a listed file is missing, or they are too big', async () => {
    const { out } = built('x'.repeat(11 * 1024 * 1024));
    expect((await read(out)).message).toMatch(/at most 10\.0 MB/);
    const other = built();
    writeFileSync(
      join(other.out, 'plugin.json'),
      JSON.stringify({
        name: 'diary',
        about: 'A page a day.',
        mcp: false,
        minCli: '0.0.7',
        files: { 'server.mjs': sha256('gone'), 'ui.mjs': sha256('gone') },
      }),
    );
    expect((await read(other.out)).message).toMatch(/ui\.mjs/);
  });
});
