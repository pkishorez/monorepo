import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PACKAGES } from '../../content/index.ts';

const mdx = (dir: string): Array<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? mdx(join(dir, entry.name))
      : entry.name.endsWith('.mdx')
        ? [join(dir, entry.name)]
        : [],
  );

const PATHS = new Set([
  '/',
  ...PACKAGES.flatMap((pkg) => [
    `/${pkg.id}`,
    ...(pkg.contents.fullScreen ? [pkg.contents.fullScreen.href] : []),
    ...pkg.contents.docs.map((doc) => `/${pkg.id}/${doc.slug}`),
  ]),
]);

describe('docs links', () => {
  const articles = PACKAGES.map((pkg) =>
    join(import.meta.dirname, pkg.id, 'articles'),
  );
  for (const file of articles.flatMap(mdx)) {
    it(file.slice(import.meta.dirname.length + 1), () => {
      const links = [
        ...readFileSync(file, 'utf8').matchAll(/\]\((\/[^)\s#]*)/g),
      ];
      for (const [, path] of links)
        expect(PATHS, `${path} is not on the site`).toContain(path);
    });
  }
});
