import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';
import { buildUi } from '../../real/ui.js';

declare module 'vitest' {
  export interface ProvidedContext {
    readonly bundle: string;
  }
}

const CLI = fileURLToPath(new URL('../../../../../', import.meta.url));

const TODOS = fileURLToPath(
  new URL('../../../../../../plugins/todos', import.meta.url),
);

export default async function setup(project: TestProject) {
  const out = mkdtempSync(join(CLI, 'node_modules', '.kc-bundle-'));
  await buildUi({ root: TODOS, out });
  project.provide('bundle', out);
  return () => rmSync(out, { recursive: true, force: true });
}
