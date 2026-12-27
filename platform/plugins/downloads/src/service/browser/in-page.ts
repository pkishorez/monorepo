import type { FileStore } from '@kestack/opfs-files';
import type {
  DownloadsPlugin,
  Named,
  NativeList,
  Reason,
} from '../../contract/index.ts';
import type { Kept, Records } from './records.ts';
import { transfer } from './transfer.ts';

export interface Page {
  readonly files: FileStore | null;
  readonly records: Records;
  readonly get: typeof fetch;
  readonly lock: <A>(name: string, run: () => Promise<A>) => Promise<A>;
  readonly waitToRetry: (tries: number, signal: AbortSignal) => Promise<void>;
  readonly keepForGood: () => void;
  readonly urls: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>;
  readonly now: () => number;
}

export class PageError extends Error {
  readonly code: Reason;
  constructor(code: Reason, message: string) {
    super(message);
    this.code = code;
  }
}

const MOST_TRIES = 5;

const missing = (id: string) =>
  new PageError('NotFound', `There is no download "${id}".`);

const withoutQuery = (url: string) => {
  const address = new URL(url);
  address.search = '';
  return address.href;
};

const hexOf = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

export interface DownloadsInPage extends DownloadsPlugin {
  readonly file: (named: Named) => Promise<File>;
  readonly close: () => void;
}

export const downloadsInPage = (page: Page): DownloadsInPage => {
  const { records } = page;
  let isClosed = false;
  const listeners = new Set<(list: NativeList) => void>();
  const running = new Map<string, AbortController>();
  const addresses = new Map<string, string>();

  const listNow = (): NativeList => ({
    downloads: records
      .all()
      .map(({ id, url, title, state, done, total, why }) => ({
        id,
        url,
        title,
        state,
        done,
        total,
        why,
      })),
  });
  const tell = () => {
    const list = listNow();
    for (const listener of listeners) listener(list);
  };
  const files = () => {
    if (page.files === null)
      throw new PageError('Failed', 'This browser cannot keep files.');
    return page.files;
  };
  const nameOf = (id: string) => encodeURIComponent(id);
  const lockOf = (id: string) => `kestack.downloads/${id}`;

  const change = (id: string, changed: Partial<Kept>) => {
    const kept = records.get(id);
    if (kept === null) return;
    records.put({ ...kept, ...changed });
    tell();
  };
  const isWanted = (id: string) =>
    !isClosed && records.get(id)?.state === 'Downloading';
  const whileWanted = (id: string, changed: Partial<Kept>) => {
    if (isWanted(id)) change(id, changed);
  };

  const finish = async (id: string, size: number) => {
    const kept = records.get(id);
    if (kept === null) return;
    const { url, sha256 } = kept;
    if (sha256 !== null) {
      const file = await files().openFile(nameOf(id));
      const found =
        file === null
          ? null
          : hexOf(
              await crypto.subtle.digest('SHA-256', await file.arrayBuffer()),
            );
      if (found !== sha256) {
        await files().remove(nameOf(id));
        return whileWanted(id, {
          state: 'Failed',
          done: 0,
          total: null,
          why: 'The file is not the one that was expected.',
        });
      }
    }
    whileWanted(id, {
      state: 'Done',
      url: withoutQuery(url),
      done: size,
      total: size,
      why: null,
    });
  };

  const carryOn = async (id: string, signal: AbortSignal) => {
    let tries = 0;
    while (!signal.aborted) {
      const kept = records.get(id);
      if (kept?.state !== 'Downloading') return;
      const before = await files().size(nameOf(id));
      const ended = await transfer(kept, {
        files: files(),
        name: nameOf(id),
        get: page.get,
        signal,
        note: (noted) => whileWanted(id, noted),
      });
      if (ended._tag === 'Stopped' || signal.aborted) return;
      if (ended._tag === 'Whole') return finish(id, ended.size);
      if (ended._tag === 'Refused')
        return whileWanted(id, { state: 'Failed', why: ended.why });
      const progressed = (await files().size(nameOf(id))) > before;
      tries = progressed ? 1 : tries + 1;
      if (tries > MOST_TRIES)
        return whileWanted(id, { state: 'Failed', why: ended.why });
      await page.waitToRetry(tries, signal);
    }
  };

  const run = (id: string) => {
    running.get(id)?.abort();
    const controller = new AbortController();
    running.set(id, controller);
    void page
      .lock(lockOf(id), () => carryOn(id, controller.signal))
      .catch((error: unknown) =>
        whileWanted(id, {
          state: 'Failed',
          why: error instanceof Error ? error.message : String(error),
        }),
      )
      .finally(() => {
        if (running.get(id) === controller) running.delete(id);
      });
  };

  const stop = (id: string) => {
    running.get(id)?.abort();
    running.delete(id);
  };

  const forgetAddress = (id: string) => {
    const address = addresses.get(id);
    if (address !== undefined) page.urls.revokeObjectURL(address);
    addresses.delete(id);
  };

  const settle = () => {
    for (const { id, state } of records.all())
      if (state === 'Downloading' && !running.has(id)) run(id);
    for (const id of running.keys()) if (!isWanted(id)) stop(id);
  };

  records.onOtherPage(() => {
    settle();
    tell();
  });
  if (page.files !== null) settle();

  const file = async ({ id }: Named) => {
    const kept = records.get(id);
    if (kept === null) throw missing(id);
    if (kept.state !== 'Done')
      throw new PageError('NotDone', `"${id}" is not downloaded yet.`);
    const found = await files().openFile(nameOf(id), kept.type);
    if (found === null)
      throw new PageError('NotFound', `The file of "${id}" is gone.`);
    return found;
  };

  return {
    start: async ({ id, url, title, sha256 }) => {
      const name = nameOf(id);
      if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol))
        throw new PageError('Failed', `Not an http(s) address: ${url}`);
      const kept = records.get(id);
      if (kept?.state === 'Downloading' && kept.url === url) return;
      if (kept?.state === 'Done' && (await files().openFile(name)) !== null)
        return;
      files();
      page.keepForGood();
      records.put({
        done: 0,
        total: null,
        edition: null,
        type: '',
        startedAt: page.now(),
        ...kept,
        id,
        url,
        title,
        sha256,
        state: 'Downloading',
        why: null,
      });
      tell();
      run(id);
    },
    pause: async ({ id }) => {
      const kept = records.get(id);
      if (kept === null) throw missing(id);
      if (kept.state !== 'Downloading') return;
      change(id, { state: 'Paused' });
      stop(id);
    },
    resume: async ({ id }) => {
      const kept = records.get(id);
      if (kept === null) throw missing(id);
      if (kept.state === 'Done' || kept.state === 'Downloading') return;
      change(id, { state: 'Downloading', why: null });
      run(id);
    },
    remove: async ({ id }) => {
      records.drop(id);
      stop(id);
      forgetAddress(id);
      tell();
      await page.lock(lockOf(id), () => files().remove(nameOf(id)));
    },
    list: async () => listNow(),
    file,
    close: () => {
      isClosed = true;
      for (const id of running.keys()) stop(id);
      for (const id of addresses.keys()) forgetAddress(id);
      records.close();
    },
    url: async ({ id }) => {
      const found = await file({ id });
      const known = addresses.get(id);
      if (known !== undefined) return { url: known };
      const address = page.urls.createObjectURL(found);
      addresses.set(id, address);
      return { url: address };
    },
    addListener: async (_event, listener) => {
      listeners.add(listener);
      return {
        remove: async () => {
          listeners.delete(listener);
        },
      };
    },
  };
};
