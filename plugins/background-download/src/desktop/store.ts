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

/*
 * What the desktop version keeps on disk, in the plugin's own folder:
 * `downloads.json`, every download with what it needs to run again after
 * a restart, and `files/`, one file per download. A change is written at
 * once; progress at most once a second, so a crash loses at most a
 * second of it, and the file on disk says how far it really got.
 */

/** A download as the desktop keeps it: the public fields, its request, and the type of what it got. */
export interface Entry extends Download {
  readonly headers: Record<string, string>;
  readonly type: string | null;
  readonly createdAt: number;
}

const PROGRESS_EVERY = 1000;

/** The downloads in `folder`, kept in memory and on disk. */
export const openStore = (folder: string) => {
  const files = join(folder, 'files');
  mkdirSync(files, { recursive: true });
  const index = join(folder, 'downloads.json');
  const entries = new Map<string, Entry>();
  if (existsSync(index)) {
    try {
      for (const entry of JSON.parse(readFileSync(index, 'utf8')) as Entry[])
        entries.set(entry.id, entry);
    } catch {
      // A torn write: start over rather than not at all.
    }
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
    /** Keeps `entry`; `progress` alone is written at most once a second. */
    put: (entry: Entry, progress = false) => {
      entries.set(entry.id, entry);
      if (!progress || Date.now() - savedAt >= PROGRESS_EVERY) save();
    },
    delete: (id: string) => {
      entries.delete(id);
      rmSync(fileOf(id), { force: true });
      save();
    },
    /** Where the file of download `id` is kept. */
    fileOf: (id: string) => fileOf(id),
  };

  function fileOf(id: string) {
    return join(files, encodeURIComponent(id));
  }
};

export type Store = ReturnType<typeof openStore>;
