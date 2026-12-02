import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { customs, page } from '../real/customs.js';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const customFolder = () => {
  const folder = mkdtempSync(join(tmpdir(), 'customs-'));
  folders.push(folder);
  return folder;
};

const put = (
  folder: string,
  name: string,
  files: Readonly<Record<string, string>>,
) => {
  mkdirSync(join(folder, name), { recursive: true });
  for (const [file, text] of Object.entries(files))
    writeFileSync(join(folder, name, file), text);
};

const manifest = (name: string) =>
  JSON.stringify({ name, title: 'Notes', about: 'Notes kept here' });

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

describe('the Custom Plugins in a folder', () => {
  it('finds each whole one, with the sha256 of its server and its page', async () => {
    const folder = customFolder();
    put(folder, 'notes', {
      'manifest.json': manifest('notes'),
      'plugin.mjs': 'server',
      'ui.html': '<h1>Notes</h1>',
    });
    const found = await Effect.runPromise(customs(folder));
    expect(found).toEqual([
      {
        manifest: { name: 'notes', title: 'Notes', about: 'Notes kept here' },
        hash: sha256('server'),
        page: sha256('<h1>Notes</h1>'),
        file: join(folder, 'notes', 'plugin.mjs'),
        pageFile: join(folder, 'notes', 'ui.html'),
      },
    ]);
    expect(await Effect.runPromise(page(found[0]!.pageFile))).toBe(
      '<h1>Notes</h1>',
    );
  });

  it('skips one missing a file, one whose manifest does not read, and one named for another folder', async () => {
    const folder = customFolder();
    put(folder, 'no-page', {
      'manifest.json': manifest('no-page'),
      'plugin.mjs': 'server',
    });
    put(folder, 'broken', {
      'manifest.json': '{ "name": "broken" }',
      'plugin.mjs': 'server',
      'ui.html': 'page',
    });
    put(folder, 'moved', {
      'manifest.json': manifest('elsewhere'),
      'plugin.mjs': 'server',
      'ui.html': 'page',
    });
    expect(await Effect.runPromise(customs(folder))).toEqual([]);
  });

  it('finds none in a folder that is not there', async () => {
    expect(
      await Effect.runPromise(customs(join(customFolder(), 'missing'))),
    ).toEqual([]);
    expect(await Effect.runPromise(page('/no/such/ui.html'))).toBeNull();
  });
});
