/**
 * What the page and the worker share: download records in IndexedDB, files in
 * Cache Storage, and a BroadcastChannel that tells every other context about
 * each change.
 */
import type { Download } from '../../../contract/index.ts';
import { finished } from '../../../shared/index.ts';
import { type Message, openChannel } from './channel.ts';
import { dropFile, readFile, saveFile } from './files.ts';
import { add, type Entry, erase, read, readAll, update } from './records.ts';

export type { Entry } from './records.ts';
export type {
  BackgroundFetchManager,
  BackgroundFetchRegistration,
} from './background-fetch.ts';
export { PING } from './background-fetch.ts';

export const toDownload = (entry: Entry): Download => ({
  id: entry.id,
  url: entry.url,
  title: entry.title,
  state: entry.state,
  received: entry.received,
  total: entry.total,
  error: entry.error,
});

export const finishedEntry = (entry: Entry): boolean => finished(entry.state);

export interface Store {
  readonly all: () => Promise<Entry[]>;
  readonly get: (id: string) => Promise<Entry | undefined>;
  /** `false` when the id is taken. */
  readonly create: (entry: Entry) => Promise<boolean>;
  /**
   * Changes an entry atomically and tells everyone. `change` returns
   * `undefined` to leave it; resolves with the new entry, or `undefined`.
   */
  readonly change: (
    id: string,
    change: (entry: Entry) => Entry | undefined,
  ) => Promise<Entry | undefined>;
  /** Forgets the entry and its file, and tells everyone. */
  readonly forget: (id: string) => Promise<void>;
  readonly saveFile: (id: string, response: Response) => Promise<void>;
  readonly file: (id: string) => Promise<Response | undefined>;
  readonly dropFile: (id: string) => Promise<void>;
  /** Hears what other contexts change. */
  readonly listen: (receive: (message: Message) => void) => () => void;
  readonly close: () => void;
}

/**
 * Opens the shared store. `onChange` hears this context's own changes (a
 * BroadcastChannel does not echo them).
 */
export const openStore = (
  options: { readonly onChange?: (download: Download) => void } = {},
): Store => {
  const channel = openChannel();
  const tell = (entry: Entry) => {
    const download = toDownload(entry);
    channel.post({ type: 'change', download });
    options.onChange?.(download);
  };
  return {
    all: readAll,
    get: read,
    create: async (entry) => {
      const created = await add(entry);
      if (created) tell(entry);
      return created;
    },
    change: async (id, change) => {
      const next = await update(id, change);
      if (next !== undefined) tell(next);
      return next;
    },
    forget: async (id) => {
      await erase(id);
      await dropFile(id).catch(() => {});
      channel.post({ type: 'removed', id });
    },
    saveFile,
    file: readFile,
    dropFile,
    listen: channel.listen,
    close: channel.close,
  };
};
