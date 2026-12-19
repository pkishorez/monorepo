import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { plan } from './preview-plan.mjs';

const targets = (value) =>
  value === null || value === undefined
    ? []
    : typeof value === 'string'
      ? [value]
      : Object.values(value).flatMap(targets);

const ships = (files, target) => {
  const path = target.replace(/^\.\//, '');
  return files
    .filter((file) => !file.startsWith('!'))
    .map((file) => file.replace(/^\.\//, '').replace(/\/$/, ''))
    .some((file) => path === file || path.startsWith(`${file}/`));
};

export const unshipped = (pkg) =>
  pkg.files === undefined
    ? []
    : Object.entries(pkg.exports ?? {}).flatMap(([key, value]) =>
        targets(value)
          .filter((target) => !ships(pkg.files, target))
          .map((target) => `${pkg.name}: ${key} → ${target}`),
      );

export const check = (root) =>
  plan(root).flatMap((path) =>
    unshipped(
      JSON.parse(readFileSync(join(root, path, 'package.json'), 'utf8')),
    ),
  );
