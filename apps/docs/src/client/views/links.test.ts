import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, it } from 'vitest';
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

it('links only to pages that are on the site', () => {
  const files = PACKAGES.flatMap((pkg) =>
    mdx(join(import.meta.dirname, pkg.id, 'articles')),
  );
  expect(files).not.toEqual([]);
  const bad = files.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/\]\((\/[^)\s#]*)/g)]
      .map(([, path = '']) => path)
      .filter((path) => !PATHS.has(path))
      .map((path) => `${relative(import.meta.dirname, file)}: ${path}`),
  );
  expect(bad).toEqual([]);
});
