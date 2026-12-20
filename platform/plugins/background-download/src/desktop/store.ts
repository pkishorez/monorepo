import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import type { Download } from '../contract/index.ts';

export interface Entry extends Download {
  readonly headers: Record<string, string>;
  readonly type: string | null;
  readonly createdAt: number;
}

const PROGRESS_SAVED_EVERY_MS = 1000;

export const openStore = (folder: string) => {
  const files = join(folder, 'files');
  mkdirSync(files, { recursive: true });
  const index = join(folder, 'downloads.json');
  const entries = new Map<string, Entry>();
  if (existsSync(index)) {
    try {
      for (const entry of JSON.parse(readFileSync(index, 'utf8')) as Entry[])
        entries.set(entry.id, entry);
    } catch {}
  }

  let savedAt = 0;
  const save = () => {
    savedAt = Date.now();
    const temporary = `${index}.tmp`;
    writeFileSync(temporary, JSON.stringify([...entries.values()]));
    renameSync(temporary, index);
  };

  return {
    all: (): ReadonlyArray<Entry> =>
      [...entries.values()].sort((a, b) => b.createdAt - a.createdAt),
    get: (id: string) => entries.get(id),
    put: (entry: Entry, progress = false) => {
      entries.set(entry.id, entry);
      if (!progress || Date.now() - savedAt >= PROGRESS_SAVED_EVERY_MS) save();
    },
    delete: (id: string) => {
      entries.delete(id);
      rmSync(fileOf(id), { force: true });
      save();
    },
    fileOf: (id: string) => fileOf(id),
  };

  function fileOf(id: string) {
    return join(files, encodeURIComponent(id));
  }
};

export type Store = ReturnType<typeof openStore>;
