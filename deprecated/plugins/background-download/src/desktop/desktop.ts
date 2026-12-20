import { createWriteStream, existsSync, rmSync, statSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { net } from 'electron';
import { desktopPlugin } from '@kestack/desktop-platform';
import {
  type BackgroundDownloadPlugin,
  type Chunk,
  type Download,
  PluginError,
  type ReadRequest,
  type Source,
  type StartRequest,
} from '../contract/index.ts';
import { finished } from '../shared/index.ts';
import { type Entry, openStore } from './store.ts';

const PROGRESS_TOLD_EVERY_MS = 250;

const absolute = (url: string): string => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      return parsed.href;
  } catch {}
  throw new PluginError('Failed', `Not an absolute http(s) URL: ${url}`);
};

const toDownload = (entry: Entry): Download => ({
  id: entry.id,
  url: entry.url,
  title: entry.title,
  state: entry.state,
  received: entry.received,
  total: entry.total,
  error: entry.error,
});

const totalOf = (response: Response, had: number): number | null => {
  const range = response.headers.get('content-range');
  const whole = range === null ? null : /\/(\d+)$/.exec(range)?.[1];
  if (whole !== undefined && whole !== null) return Number(whole);
  const length = response.headers.get('content-length');
  return length === null ? null : Number(length) + had;
};

export default desktopPlugin<BackgroundDownloadPlugin>(
  'BackgroundDownload',
  ({ dataDir, emit }) => {
    const store = openStore(dataDir);
    const running = new Map<string, AbortController>();

    const put = (entry: Entry, progress = false) => {
      store.put(entry, progress);
      emit('change', toDownload(entry));
    };

    const known = (id: string): Entry => {
      const entry = store.get(id);
      if (entry === undefined)
        throw new PluginError('NotFound', `No download with id "${id}".`);
      return entry;
    };

    const stillWanted = (id: string, signal: AbortSignal) =>
      !signal.aborted && store.get(id) !== undefined;

    const run = async (start: Entry) => {
      const controller = new AbortController();
      const { signal } = controller;
      running.set(start.id, controller);
      const path = store.fileOf(start.id);
      const had = existsSync(path) ? statSync(path).size : 0;
      let entry: Entry = { ...start, state: 'running', error: null };
      put(entry);
      try {
        const response = await net.fetch(entry.url, {
          headers: {
            ...entry.headers,
            ...(had > 0 ? { Range: `bytes=${had}-` } : {}),
          },
          signal,
        });
        if (!response.ok || response.body === null)
          throw new Error(`The server answered ${response.status}.`);
        const resumed = response.status === 206;
        entry = {
          ...entry,
          received: resumed ? had : 0,
          total: totalOf(response, resumed ? had : 0),
          type: response.headers.get('content-type'),
        };
        put(entry);
        let toldAt = 0;
        const count = new Transform({
          transform(chunk: Buffer, _encoding, next) {
            entry = { ...entry, received: entry.received + chunk.length };
            if (Date.now() - toldAt >= PROGRESS_TOLD_EVERY_MS) {
              toldAt = Date.now();
              put(entry, true);
            }
            next(null, chunk);
          },
        });
        await pipeline(
          Readable.fromWeb(response.body as never),
          count,
          createWriteStream(path, { flags: resumed ? 'a' : 'w' }),
          { signal },
        );
        if (!stillWanted(entry.id, signal)) return;
        put({
          ...entry,
          state: 'done',
          total: entry.total ?? entry.received,
        });
      } catch (error) {
        if (!stillWanted(entry.id, signal)) return;
        put({
          ...entry,
          state: 'failed',
          error: error instanceof Error ? error.message : String(error),
        });
      } finally {
        if (running.get(start.id) === controller) running.delete(start.id);
      }
    };

    const stop = (id: string) => {
      running.get(id)?.abort();
      running.delete(id);
    };

    for (const entry of store.all())
      if (!finished(entry.state) && entry.state !== 'paused') void run(entry);

    return {
      support: () =>
        Promise.resolve({ background: process.platform === 'darwin' }),

      start: async (request: StartRequest) => {
        if (store.get(request.id) !== undefined)
          throw new PluginError(
            'Exists',
            `A download with id "${request.id}" already exists. Remove it first.`,
          );
        const entry: Entry = {
          id: request.id,
          url: absolute(request.url),
          title: request.title,
          state: 'queued',
          received: 0,
          total: null,
          error: null,
          headers: { ...request.headers },
          type: null,
          createdAt: Date.now(),
        };
        rmSync(store.fileOf(entry.id), { force: true });
        put(entry);
        void run(entry);
        return toDownload(entry);
      },

      get: ({ id }: { id: string }) => {
        const entry = store.get(id);
        return Promise.resolve({
          download: entry === undefined ? null : toDownload(entry),
        });
      },

      list: () => Promise.resolve({ downloads: store.all().map(toDownload) }),

      pause: async ({ id }: { id: string }) => {
        const entry = known(id);
        if (finished(entry.state) || entry.state === 'paused') return;
        stop(id);
        const path = store.fileOf(id);
        const received = existsSync(path)
          ? statSync(path).size
          : entry.received;
        put({ ...entry, state: 'paused', received, error: null });
      },

      resume: async ({ id }: { id: string }) => {
        const entry = known(id);
        if (entry.state === 'done') return toDownload(entry);
        if (entry.state === 'running') return toDownload(entry);
        const path = store.fileOf(id);
        const received = existsSync(path) ? statSync(path).size : 0;
        const next: Entry = {
          ...entry,
          state: 'queued',
          received,
          error: null,
        };
        put(next);
        void run(next);
        return toDownload(next);
      },

      cancel: async ({ id }: { id: string }) => {
        const entry = known(id);
        if (finished(entry.state)) return;
        stop(id);
        rmSync(store.fileOf(id), { force: true });
        put({ ...entry, state: 'cancelled', error: null });
      },

      remove: async ({ id }: { id: string }) => {
        stop(id);
        if (store.get(id) !== undefined) store.delete(id);
      },

      src: async ({ id }: { id: string }): Promise<Source> => {
        const entry = known(id);
        if (entry.state !== 'done')
          throw new PluginError(
            'NotFound',
            `Download "${id}" is ${entry.state}; it has no file yet.`,
          );
        return { url: null, type: entry.type };
      },

      read: async ({ id, offset, length }: ReadRequest): Promise<Chunk> => {
        const entry = known(id);
        if (entry.state !== 'done')
          throw new PluginError(
            'NotFound',
            `Download "${id}" is ${entry.state}; it has no file yet.`,
          );
        const file = await open(store.fileOf(id), 'r').catch(() => {
          throw new PluginError(
            'NotFound',
            `The file of download "${id}" is gone.`,
          );
        });
        try {
          const { size } = await file.stat();
          const start = Math.min(Math.max(0, offset), size);
          const bytes = Buffer.alloc(
            Math.max(0, Math.min(length, size - start)),
          );
          await file.read(bytes, 0, bytes.length, start);
          return {
            data: bytes.toString('base64'),
            eof: start + bytes.length >= size,
          };
        } finally {
          await file.close();
        }
      },
    };
  },
);
