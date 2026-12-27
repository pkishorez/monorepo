import { memoryFileStore } from '@kestack/opfs-files';
import type { NativeDownload } from '../../../contract/index.ts';
import { downloadsInPage, type Page } from '../in-page.ts';
import { recordsIn } from '../records.ts';

export const bytesOf = (size: number, seed = 1) =>
  Uint8Array.from({ length: size }, (_, at) => (at * 31 + seed) % 251);

export const sha256Of = async (bytes: Uint8Array<ArrayBuffer>) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('');

export interface Served {
  bytes: Uint8Array<ArrayBuffer>;
  etag: string;
  ranges: boolean;
  status: number | null;
  cutAfter: Array<number>;
  holdAt: number | null;
}

export const fakeServer = (size = 5000) => {
  const served: Served = {
    bytes: bytesOf(size),
    etag: '"one"',
    ranges: true,
    status: null,
    cutAfter: [],
    holdAt: null,
  };
  const asked: Array<string | null> = [];
  const askedAt: Array<string> = [];
  const get: typeof fetch = async (url, init) => {
    askedAt.push(String(url));
    const range = new Headers(init?.headers).get('range');
    asked.push(range);
    if (served.status !== null)
      return new Response('no', { status: served.status });
    const from =
      range !== null && served.ranges ? Number(/\d+/.exec(range)?.[0]) : 0;
    if (from > 0 && from >= served.bytes.byteLength)
      return new Response('no', { status: 416 });
    const rest = served.bytes.subarray(from);
    const cut = served.cutAfter.shift();
    const { holdAt } = served;
    let at = 0;
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => {
        init?.signal?.addEventListener('abort', () =>
          controller.error(new Error('aborted')),
        );
      },
      pull: (controller) => {
        if (cut !== undefined && at >= cut)
          return controller.error(new Error('cut'));
        if (holdAt !== null && at >= holdAt)
          return new Promise<void>(() => undefined);
        if (at >= rest.byteLength) return controller.close();
        const end = Math.min(at + 500, rest.byteLength);
        controller.enqueue(rest.slice(at, end));
        at = end;
        return undefined;
      },
    });
    return new Response(body, {
      status: from > 0 ? 206 : 200,
      headers: {
        'content-length': `${rest.byteLength}`,
        'content-type': 'video/mp4',
        etag: served.etag,
      },
    });
  };
  return { served, asked, askedAt, get };
};

const fakeStorage = (): Storage => {
  const kept = new Map<string, string>();
  return {
    get length() {
      return kept.size;
    },
    clear: () => kept.clear(),
    getItem: (key) => kept.get(key) ?? null,
    key: (at) => [...kept.keys()][at] ?? null,
    removeItem: (key) => void kept.delete(key),
    setItem: (key, value) => void kept.set(key, value),
  };
};

export const fakeBrowser = (get: typeof fetch) => {
  const files = memoryFileStore();
  const storage = fakeStorage();
  const held = new Map<string, Promise<unknown>>();
  const channels = new Set<EventTarget>();
  let clock = 0;
  const lock: Page['lock'] = (name, run) => {
    const next = (held.get(name) ?? Promise.resolve()).then(run, run);
    held.set(
      name,
      next.catch(() => undefined),
    );
    return next;
  };
  const openPage = () => {
    const channel = new EventTarget();
    channels.add(channel);
    const postMessage = () =>
      queueMicrotask(() => {
        for (const one of channels)
          if (one !== channel) one.dispatchEvent(new Event('message'));
      });
    const plugin = downloadsInPage({
      files,
      records: recordsIn(storage, {
        postMessage,
        addEventListener: channel.addEventListener.bind(channel),
        close: () => void channels.delete(channel),
      }),
      get,
      lock,
      waitToRetry: async () => undefined,
      keepForGood: () => undefined,
      urls: { createObjectURL: () => 'blob:it', revokeObjectURL: () => {} },
      now: () => (clock += 1),
    });
    const until = async (
      id: string,
      isSo: (one: NativeDownload | undefined) => boolean,
    ) => {
      for (let tries = 0; tries < 400; tries += 1) {
        const { downloads } = await plugin.list();
        const one = downloads.find((download) => download.id === id);
        if (isSo(one)) return one;
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      throw new Error(`Never so: ${JSON.stringify(await plugin.list())}`);
    };
    return { plugin, until };
  };
  return { files, storage, openPage };
};
