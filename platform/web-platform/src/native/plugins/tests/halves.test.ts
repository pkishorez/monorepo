import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pluginHalves, pluginPackages } from '../node/index.ts';

const workspace = (
  dependencies: Record<string, string>,
  packages: Record<string, object>,
) => {
  const root = mkdtempSync(join(tmpdir(), 'plugin-halves-'));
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

describe('pluginHalves', () => {
  it("names each dependency's half by its door, in the app's order", () => {
    const app = workspace(
      { '@x/download': '1', react: '1', '@x/tray': '1', '@x/sync': '1' },
      {
        '@x/download': {
          kestack: { plugin: { worker: './worker', desktop: './desktop' } },
        },
        react: {},
        '@x/tray': { kestack: { plugin: { desktop: './desktop' } } },
        '@x/sync': { kestack: { plugin: { worker: './worker' } } },
      },
    );
    expect(pluginHalves(app, 'worker')).toEqual([
      '@x/download/worker',
      '@x/sync/worker',
    ]);
    expect(pluginHalves(app, 'desktop')).toEqual([
      '@x/download/desktop',
      '@x/tray/desktop',
    ]);
  });

  it('walks transitive dependencies, handles cycles, and deduplicates', () => {
    const app = workspace(
      { '@x/feature': '1', '@x/tray': '1' },
      {
        '@x/feature': {
          dependencies: { '@x/download': '1', '@x/cycle-a': '1' },
        },
        '@x/download': {
          kestack: { plugin: { worker: './worker', desktop: './desktop' } },
        },
        '@x/cycle-a': {
          dependencies: { '@x/cycle-b': '1' },
        },
        '@x/cycle-b': {
          dependencies: { '@x/cycle-a': '1', '@x/tray': '1' },
          kestack: { plugin: { worker: './worker' } },
        },
        '@x/tray': { kestack: { plugin: { desktop: './desktop' } } },
      },
    );
    expect(pluginHalves(app, 'worker')).toEqual([
      '@x/download/worker',
      '@x/cycle-b/worker',
    ]);
    expect(pluginHalves(app, 'desktop')).toEqual([
      '@x/download/desktop',
      '@x/tray/desktop',
    ]);
  });

  it('reports native requirements and whether each plugin is a direct dependency', () => {
    const app = workspace(
      { '@x/feature': '1', '@x/haptics': '1' },
      {
        '@x/feature': { dependencies: { '@x/custom': '1' } },
        '@x/custom': {
          version: '1.4.2',
          capacitor: { ios: { src: 'ios' }, android: { src: 'android' } },
          kestack: {
            plugin: {
              android: {
                permissions: ['android.permission.ACCESS_NETWORK_STATE'],
              },
            },
          },
        },
        '@x/haptics': {
          kestack: {
            plugin: {
              capacitor: ['@capacitor/haptics'],
              ios: { plistKeys: ['NSExampleUsageDescription'] },
            },
          },
        },
      },
    );
    expect(pluginPackages(app)).toEqual([
      {
        name: '@x/custom',
        version: '1.4.2',
        direct: false,
        hasCapacitorNative: true,
        halves: {},
        native: {
          android: { permissions: ['android.permission.ACCESS_NETWORK_STATE'] },
        },
      },
      {
        name: '@x/haptics',
        version: '0.0.0',
        direct: true,
        hasCapacitorNative: false,
        halves: {},
        native: {
          capacitor: ['@capacitor/haptics'],
          ios: { plistKeys: ['NSExampleUsageDescription'] },
        },
      },
    ]);
  });

  it('is none for a folder with no package.json, or a dependency not installed', () => {
    expect(pluginHalves(tmpdir(), 'worker')).toEqual([]);
    expect(
      pluginHalves(workspace({ '@x/missing': '1' }, {}), 'worker'),
    ).toEqual([]);
  });
});
