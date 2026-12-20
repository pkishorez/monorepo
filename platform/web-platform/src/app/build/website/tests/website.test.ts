import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { copyWebsite } from '../website.ts';

const temp = mkdtempSync(join(tmpdir(), 'web-platform-website-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

const sha = '0'.repeat(64);

const built = (name: string, entry = '/_shell.html') => {
  const dist = join(temp, name, 'dist');
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(dist, path)), { recursive: true });
    writeFileSync(join(dist, path), text);
  };
  put('_shell.html', '<html></html>');
  put('assets/app.js', 'run()');
  put('sw.js', 'worker()');
  put(
    '__manifest.json',
    JSON.stringify({
      app: 'app.example.notes',
      version: 'b1',
      builtAt: '2026-12-20T10:00:00.000Z',
      files: [
        { path: '/_shell.html', sha256: sha, bytes: 13 },
        { path: '/assets/app.js', sha256: sha, bytes: 5 },
      ],
      entry,
      plugins: {},
    }),
  );
  return { dist, into: join(temp, name, 'web') };
};

describe('copyWebsite', () => {
  it('copies what the manifest lists, the manifest, and the entry as index.html', () => {
    const { dist, into } = built('copies');
    expect(copyWebsite(dist, into).version).toBe('b1');
    expect(readFileSync(join(into, 'index.html'), 'utf8')).toBe(
      '<html></html>',
    );
    expect(existsSync(join(into, 'assets/app.js'))).toBe(true);
    expect(existsSync(join(into, '__manifest.json'))).toBe(true);
    expect(existsSync(join(into, 'sw.js'))).toBe(false);
  });

  it('fails when the website is not built', () => {
    expect(() => copyWebsite(join(temp, 'none'), join(temp, 'web'))).toThrow(
      /build the website first/,
    );
  });

  it('fails when the website is built for a folder other than /', () => {
    const { dist, into } = built('docs', '/docs/_shell.html');
    expect(() => copyWebsite(dist, into)).toThrow(/built for \//);
  });
});
