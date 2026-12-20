import type { Download } from '../../../contract/index.ts';
import { finished } from '../../../shared/index.ts';
import { type Message, openChannel } from './channel.ts';
import {
  dropFile,
  opfsFileSize,
  opfsStore,
  readBlob,
  readFile,
  resetOpfsFile,
  saveFile,
  writeChunk,
} from './files.ts';
import { add, type Entry, erase, read, readAll, update } from './records.ts';

export type { Entry } from './records.ts';
export type {
  BackgroundFetchManager,
  BackgroundFetchRegistration,
} from './background-fetch.ts';
export { PING } from './background-fetch.ts';
export { setOpfsStoreForTests } from './files.ts';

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
  readonly create: (entry: Entry) => Promise<boolean>;
  readonly change: (
    id: string,
    change: (entry: Entry) => Entry | undefined,
  ) => Promise<Entry | undefined>;
  readonly forget: (id: string) => Promise<void>;
  readonly saveFile: (id: string, response: Response) => Promise<void>;
  readonly file: (
    id: string,
    contentType?: string | null,
  ) => Promise<Response | undefined>;
  readonly blob: (
    id: string,
    contentType?: string | null,
  ) => Promise<Blob | undefined>;
  readonly hasOpfs: () => boolean;
  readonly opfsSize: (id: string) => Promise<number>;
  readonly writeChunk: (
    id: string,
    offset: number,
    bytes: Uint8Array,
  ) => Promise<number>;
  readonly resetOpfs: (id: string) => Promise<void>;
  readonly dropFile: (id: string) => Promise<void>;
  readonly listen: (receive: (message: Message) => void) => () => void;
  readonly close: () => void;
}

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
    blob: readBlob,
    hasOpfs: () => opfsStore() !== null,
    opfsSize: opfsFileSize,
    writeChunk,
    resetOpfs: resetOpfsFile,
    dropFile,
    listen: channel.listen,
    close: channel.close,
  };
};
