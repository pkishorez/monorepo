import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach } from 'vitest';
import { checkImports } from '../index.ts';
import { sourcesOf } from '../../shared/source/index.ts';
import { listTree, parentOf } from '../../shared/tree/index.ts';

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true });
});

export const write = (files: Readonly<Record<string, string | object>>) => {
  const root = mkdtempSync(join(tmpdir(), 'monoverse-'));
  made.push(root);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(
      join(root, file),
      typeof content === 'string'
        ? content
        : `${JSON.stringify(content, null, 2)}\n`,
    );
  }
  return root;
};

export const repo = (files: Readonly<Record<string, string | object>>) => {
  const root = write(files);
  const all = Object.keys(files);
  const workspace = all
    .filter((file) => file.endsWith('/package.json'))
    .map(parentOf);
  const reports = checkImports(
    sourcesOf({ root, files: all }),
    listTree(all),
    workspace,
  );
  return {
    problems: reports.flatMap(({ problems }) =>
      problems.map(({ file, line, message }) => `${file}:${line} ${message}`),
    ),
    by: (file: string, specifier: string) =>
      reports
        .flatMap(({ imports }) => imports)
        .find((each) => each.file === file && each.specifier === specifier),
  };
};

export const pkg = (name: string, more: object = {}) => ({ name, ...more });
