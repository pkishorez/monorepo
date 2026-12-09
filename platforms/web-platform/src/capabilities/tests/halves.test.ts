import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capabilityHalves } from '../node/index.ts';

/** A workspace in a temp folder: an app at `app/`, packages hoisted to the root's node_modules. */
const workspace = (
  dependencies: Record<string, string>,
  packages: Record<string, object>,
) => {
  const root = mkdtempSync(join(tmpdir(), 'capability-halves-'));
  const app = join(root, 'app');
  mkdirSync(app);
  writeFileSync(join(app, 'package.json'), JSON.stringify({ dependencies }));
  for (const [name, manifest] of Object.entries(packages)) {
    const folder = join(root, 'node_modules', name);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'package.json'), JSON.stringify(manifest));
  }
  return app;
};

describe('capabilityHalves', () => {
  it("names each dependency's half by its door, in the app's order", () => {
    const app = workspace(
      { '@x/download': '1', react: '1', '@x/tray': '1', '@x/sync': '1' },
      {
        '@x/download': {
          kestack: { capability: { worker: './worker', desktop: './desktop' } },
        },
        react: {},
        '@x/tray': { kestack: { capability: { desktop: './desktop' } } },
        '@x/sync': { kestack: { capability: { worker: './worker' } } },
      },
    );
    expect(capabilityHalves(app, 'worker')).toEqual([
      '@x/download/worker',
      '@x/sync/worker',
    ]);
    expect(capabilityHalves(app, 'desktop')).toEqual([
      '@x/download/desktop',
      '@x/tray/desktop',
    ]);
  });

  it('is none for a folder with no package.json, or a dependency not installed', () => {
    expect(capabilityHalves(tmpdir(), 'worker')).toEqual([]);
    expect(
      capabilityHalves(workspace({ '@x/missing': '1' }, {}), 'worker'),
    ).toEqual([]);
  });
});
