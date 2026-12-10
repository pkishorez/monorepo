import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { loadPackage } from '@kestack/connect-protocol/package';
import { cleanUp, folder } from '../../../tests/fixtures/versions.js';
import { Releases } from '../contract/index.js';
import { layer, packFolder } from '../real/index.js';
import { pack, TarInvalid, unpack } from '../real/tar.js';

afterEach(cleanUp);

const sha256 = (bytes: string | Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex');

const SERVER = 'console.log("notes");\n';
const UI = 'export const ui = 1;\n';
const ICON = '<svg xmlns="http://www.w3.org/2000/svg"/>\n';
const TABLES = '[]\n';

const builtPackage = () => {
  const out = join(folder(), 'dist', 'package');
  mkdirSync(out, { recursive: true });
  const files: Record<string, string> = {
    'server.mjs': SERVER,
    'ui.mjs': UI,
    'icon.svg': ICON,
    'tables.json': TABLES,
  };
  files['plugin.json'] = JSON.stringify({
    name: 'notes',
    title: 'Notes',
    about: 'Keeps notes',
    mcp: false,
    minCli: '0.0.1',
    files: Object.fromEntries(
      Object.entries(files).map(([file, text]) => [file, sha256(text)]),
    ),
  });
  for (const [file, text] of Object.entries(files))
    writeFileSync(join(out, file), text);
  return out;
};

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

describe('packing a built Plugin into its Release asset', () => {
  it('unpacks to the same files, and they pass the Package check', async () => {
    const out = builtPackage();
    const files = unpack(await run(packFolder(out)));
    expect([...files.keys()].sort()).toEqual([
      'icon.svg',
      'plugin.json',
      'server.mjs',
      'tables.json',
      'ui.mjs',
    ]);
    expect(new TextDecoder().decode(files.get('server.mjs'))).toBe(SERVER);
    const loaded = await run(
      loadPackage((file) => Effect.succeed(files.get(file) ?? null)),
    );
    expect(loaded.package.name).toBe('notes');
  });

  it('is the same bytes every time, so a Release can be rebuilt', async () => {
    const out = builtPackage();
    expect(await run(packFolder(out))).toEqual(await run(packFolder(out)));
  });

  it('is taken by the CLI from a GitHub Release tagged <plugin>@<version>', async () => {
    const tgz = await run(packFolder(builtPackage()));
    const asset = 'https://downloads.test/notes@0.1.0/notes-0.1.0.tgz';
    const fetch = (async (input: string | URL | Request) =>
      String(input) === asset
        ? new Response(new Uint8Array(tgz), { status: 200 })
        : Response.json([
            {
              tag_name: 'notes@0.1.0',
              draft: false,
              prerelease: false,
              assets: [
                { name: 'notes-0.1.0.tgz', browser_download_url: asset },
              ],
            },
          ])) as typeof globalThis.fetch;
    const release = await run(
      Effect.flatMap(Releases, (releases) =>
        releases.newest('notes', {
          _tag: 'GitHub',
          owner: 'pkishorez',
          repo: 'monorepo',
          plugin: 'notes',
        }),
      ).pipe(Effect.provide(layer({ packages: folder(), fetch }))),
    );
    expect(release).toMatchObject({
      version: '0.1.0',
      title: 'Notes',
      tables: TABLES,
    });
  });

  it('keeps a long path, split into the ustar prefix', () => {
    const path = `${'deep/'.repeat(30)}icon.svg`;
    const files = unpack(pack(new Map([[path, new Uint8Array([1, 2, 3])]])));
    expect([...files.keys()]).toEqual([path]);
  });

  it('refuses a path outside the Package', () => {
    expect(() => pack(new Map([['../x', new Uint8Array()]]))).toThrow(
      TarInvalid,
    );
  });
});
