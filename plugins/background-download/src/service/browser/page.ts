/**
 * The web implementation Capacitor loads in a browser or PWA. Background
 * Fetch when the browser has it and the service worker runs the worker
 * plugin; otherwise a fetch this page runs while it stays open.
 */
import { WebPlugin } from '@capacitor/core';
import {
  type BackgroundDownloadPlugin,
  type Chunk,
  type Download,
  PluginError,
  type ReadRequest,
  type Source,
  type StartRequest,
  type Support,
} from '../../contract/index.ts';
import { toBase64 } from '../../shared/index.ts';
import {
  type BackgroundFetchManager,
  type Entry,
  finishedEntry,
  openStore,
  toDownload,
} from './store/index.ts';
import {
  abortBackground,
  browserManager,
  findManager,
  reconcileBackground,
  startBackground,
  watch,
} from './background-fetch.ts';
import { reconcileForeground, runForeground } from './foreground.ts';

const absolute = (url: string): string => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    // fall through
  }
  throw new PluginError('Failed', `Not an absolute http(s) URL: ${url}`);
};

const unfinished = (entry: Entry) => !finishedEntry(entry);

export class BackgroundDownloadWeb
  extends WebPlugin
  implements BackgroundDownloadPlugin
{
  private readonly store = openStore({
    onChange: (download) => this.tell(download),
  });
  /** This page's foreground downloads. */
  private readonly running = new Map<string, AbortController>();
  /** Blob URLs handed out by `src`, revoked when replaced or removed. */
  private readonly urls = new Map<string, string>();
  private manager:
    | Promise<BackgroundFetchManager | null | undefined>
    | undefined;
  /** Every method waits for the reload check first. */
  private readonly ready: Promise<void>;

  constructor() {
    super();
    this.store.listen((message) => {
      if (message.type === 'change') {
        this.tell(message.download);
        if (message.download.state === 'cancelled')
          this.stop(message.download.id);
      } else {
        this.stop(message.id);
      }
    });
    this.ready = this.reconcile().catch(() => {});
  }

  async support(): Promise<Support> {
    return { background: (await this.background()) !== undefined };
  }

  async start(request: StartRequest): Promise<Download> {
    await this.ready;
    const manager = await this.background();
    const entry: Entry = {
      id: request.id,
      url: absolute(request.url),
      title: request.title,
      state: 'queued',
      received: 0,
      total: null,
      error: null,
      headers: { ...request.headers },
      mode: manager === undefined ? 'foreground' : 'background',
      createdAt: Date.now(),
    };
    if (!(await this.store.create(entry))) {
      throw new PluginError(
        'Exists',
        `A download with id "${entry.id}" already exists. Remove it first.`,
      );
    }
    if (manager === undefined) {
      this.inPage(entry);
    } else {
      try {
        watch(
          this.store,
          await startBackground(this.store, manager, entry),
          manager,
        );
      } catch {
        // The browser may refuse a Background Fetch (Chrome on Android does
        // without the site's automatic-downloads permission): download it
        // here instead, while the page is open, rather than not at all.
        const inPage = await this.store.change(entry.id, (current) => ({
          ...current,
          mode: 'foreground',
        }));
        this.inPage(inPage ?? { ...entry, mode: 'foreground' });
      }
    }
    return toDownload((await this.store.get(entry.id)) ?? entry);
  }

  /** Downloads `entry` in this page: it goes on only while the page is open. */
  private inPage(entry: Entry): void {
    const controller = new AbortController();
    this.running.set(entry.id, controller);
    void runForeground(this.store, entry, controller.signal).finally(() =>
      this.running.delete(entry.id),
    );
  }

  async get({ id }: { id: string }): Promise<{ download: Download | null }> {
    await this.ready;
    const entry = await this.store.get(id);
    return { download: entry === undefined ? null : toDownload(entry) };
  }

  async list(): Promise<{ downloads: Download[] }> {
    await this.ready;
    return { downloads: (await this.store.all()).map(toDownload) };
  }

  async cancel({ id }: { id: string }): Promise<void> {
    await this.ready;
    const entry = await this.store.get(id);
    if (entry === undefined) {
      throw new PluginError('NotFound', `No download with id "${id}".`);
    }
    if (finishedEntry(entry)) return;
    await this.store.change(id, (current) =>
      finishedEntry(current)
        ? undefined
        : { ...current, state: 'cancelled', error: null },
    );
    this.stop(id);
    if (entry.mode === 'background') {
      await abortBackground((await browserManager())?.manager, id);
    }
  }

  async remove({ id }: { id: string }): Promise<void> {
    await this.ready;
    const entry = await this.store.get(id);
    this.stop(id);
    this.revoke(id);
    if (entry?.mode === 'background' && unfinished(entry)) {
      await abortBackground((await browserManager())?.manager, id);
    }
    await this.store.forget(id);
  }

  async src({ id }: { id: string }): Promise<Source> {
    const response = await this.file(id);
    this.revoke(id);
    const url = URL.createObjectURL(await response.blob());
    this.urls.set(id, url);
    return { url };
  }

  async read({ id, offset, length }: ReadRequest): Promise<Chunk> {
    if (
      !Number.isInteger(offset) ||
      offset < 0 ||
      !Number.isInteger(length) ||
      length < 1
    ) {
      throw new PluginError(
        'Failed',
        'read needs a whole offset of 0 or more and a length of 1 or more.',
      );
    }
    const file = await (await this.file(id)).blob();
    const end = Math.min(offset + length, file.size);
    const bytes = new Uint8Array(await file.slice(offset, end).arrayBuffer());
    return { data: toBase64(bytes), eof: end >= file.size };
  }

  /** The stored file of a `done` download. */
  private async file(id: string): Promise<Response> {
    await this.ready;
    const entry = await this.store.get(id);
    if (entry === undefined) {
      throw new PluginError('NotFound', `No download with id "${id}".`);
    }
    if (entry.state !== 'done') {
      throw new PluginError(
        'NotFound',
        `Download "${id}" is ${entry.state}; it has no file yet.`,
      );
    }
    const response = await this.store.file(id);
    if (response === undefined) {
      throw new PluginError(
        'NotFound',
        `The file of download "${id}" is gone (the browser may have cleared storage).`,
      );
    }
    return response;
  }

  private tell(download: Download) {
    this.notifyListeners('change', download);
  }

  /** Decided once per page, except while no service worker is active yet. */
  private async background(): Promise<BackgroundFetchManager | undefined> {
    this.manager ??= findManager().catch(() => null);
    const manager = await this.manager;
    if (manager === undefined) this.manager = undefined;
    return manager ?? undefined;
  }

  private stop(id: string) {
    this.running.get(id)?.abort();
    this.running.delete(id);
  }

  private revoke(id: string) {
    const url = this.urls.get(id);
    if (url !== undefined) URL.revokeObjectURL(url);
    this.urls.delete(id);
  }

  private async reconcile(): Promise<void> {
    const open = (await this.store.all()).filter(unfinished);
    const background = open.filter((entry) => entry.mode === 'background');
    const foreground = open.filter((entry) => entry.mode === 'foreground');
    if (background.length > 0) {
      const found = await browserManager();
      await reconcileBackground(this.store, found?.manager, background);
    }
    if (foreground.length > 0)
      await reconcileForeground(this.store, foreground);
  }
}
