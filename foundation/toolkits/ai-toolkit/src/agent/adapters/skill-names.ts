import * as fs from 'node:fs';
import * as path from 'node:path';

export const skillNames = (root: string): ReadonlyArray<string> => {
  try {
    return fs
      .readdirSync(path.join(root, 'skills'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
};
