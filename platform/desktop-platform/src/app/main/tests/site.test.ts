import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { fileFor, siteOf } from '../site.ts';

const web = mkdtempSync(join(tmpdir(), 'desktop-site-'));
afterAll(() => rmSync(web, { recursive: true, force: true }));
mkdirSync(join(web, 'assets'));
writeFileSync(join(web, 'index.html'), '<html></html>');
writeFileSync(join(web, 'assets/app.js'), 'run()');

describe("the app's own site", () => {
  it('holds its own pages, and no other', () => {
    const site = siteOf('app.example.notes');
    expect(site.url).toBe('app://app.example.notes/');
    expect(site.holds('app://app.example.notes/updates')).toBe(true);
    expect(site.holds('app://app.example.notes')).toBe(true);
    expect(site.holds('app://app.example.notes.evil/')).toBe(false);
    expect(site.holds('https://notes.example.app/')).toBe(false);
  });

  it('serves a file, opens every page with index.html, and nothing outside its folder', () => {
    expect(fileFor(web, '/assets/app.js')).toBe(join(web, 'assets/app.js'));
    expect(fileFor(web, '/updates')).toBe(join(web, 'index.html'));
    expect(fileFor(web, '/')).toBe(join(web, 'index.html'));
    expect(fileFor(web, '/assets/missing.js')).toBeUndefined();
    expect(fileFor(web, '/../secret')).not.toBe(join(web, '../secret'));
  });
});
