import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const made: Array<string> = [];

export const folder = (prefix = 'kc2-') => {
  const at = mkdtempSync(join(tmpdir(), prefix));
  made.push(at);
  return at;
};

export const cleanUp = () => {
  for (const at of made.splice(0)) rmSync(at, { recursive: true, force: true });
};
