import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mainSource, packagerOptions } from '../bundle.ts';

describe('the main script', () => {
  it("starts the shell with the app's config, URL and every desktop half", () => {
    const source = mainSource(
      '/app/app.config.ts',
      'https://notes.example.app',
      ['@x/download/desktop', '@x/tray/desktop'],
      { '@x/download': '1.2.0' },
    );
    expect(source).toContain('carried: {"@x/download":"1.2.0"}');
    expect(source).toContain('import app from "/app/app.config.ts";');
    expect(source).toContain('shell: desktopAppOf(app)');
    expect(source).toContain('import plugin0 from "@x/download/desktop";');
    expect(source).toContain('import plugin1 from "@x/tray/desktop";');
    expect(source).toContain('plugins: [plugin0, plugin1]');
    expect(source).toContain('url: "https://notes.example.app"');
    expect(source).toContain("web: join(here, 'web')");
  });
});

describe('packagerOptions', () => {
  const baseShell = {
    id: 'app.example.notes',
    name: 'Notes',
    url: 'https://notes.example.app',
    desktop: { build: 4 },
  };

  it('resolves icon, category, platform, arch, signing, and notarization', () => {
    const root = mkdtempSync(join(tmpdir(), 'desktop-pkg-'));
    writeFileSync(join(root, 'icon.icns'), 'icns');
    const options = packagerOptions({
      root,
      shell: {
        ...baseShell,
        desktop: {
          ...baseShell.desktop,
          icon: 'icon.icns',
          category: 'public.app-category.productivity',
        },
      },
      outDir: join(root, '.shell/desktop'),
      out: join(root, '.shell/desktop-app'),
      electronVersion: '45.6.1',
      platform: 'darwin',
      arch: 'arm64',
      sign: true,
      env: {
        APPLE_IDENTITY: 'Developer ID Application: Example',
        APPLE_ID: 'dev@example.com',
        APPLE_APP_SPECIFIC_PASSWORD: 'secret',
        APPLE_TEAM_ID: 'TEAM123',
      },
    });
    expect(options.icon).toBe(join(root, 'icon.icns'));
    expect(options.appCategoryType).toBe('public.app-category.productivity');
    expect(options.platform).toBe('darwin');
    expect(options.arch).toBe('arm64');
    expect(options.osxSign).toEqual({
      identity: 'Developer ID Application: Example',
    });
    expect(options.osxNotarize).toEqual({
      appleId: 'dev@example.com',
      appleIdPassword: 'secret',
      teamId: 'TEAM123',
    });
  });

  it('fails clearly when icon is missing or notarization is requested without signing', () => {
    const root = mkdtempSync(join(tmpdir(), 'desktop-pkg-'));
    expect(() =>
      packagerOptions({
        root,
        shell: {
          ...baseShell,
          desktop: { ...baseShell.desktop, icon: 'missing.icns' },
        },
        outDir: join(root, '.shell/desktop'),
        out: join(root, '.shell/desktop-app'),
        electronVersion: '45.6.1',
        env: {},
      }),
    ).toThrow(/not found/);

    expect(() =>
      packagerOptions({
        root,
        shell: baseShell,
        outDir: join(root, '.shell/desktop'),
        out: join(root, '.shell/desktop-app'),
        electronVersion: '45.6.1',
        env: {
          APPLE_ID: 'dev@example.com',
          APPLE_APP_SPECIFIC_PASSWORD: 'secret',
          APPLE_TEAM_ID: 'TEAM123',
        },
      }),
    ).toThrow(/requires macOS code signing/);
  });
});
