import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';

export const emptyPlace = () => {
  const path = realpathSync(mkdtempSync(join(tmpdir(), 'cli platform ')));
  onTestFinished(() => rmSync(path, { recursive: true, force: true }));
  return path;
};
