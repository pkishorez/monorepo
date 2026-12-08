// Test fixtures: in-memory stand-ins for the browser APIs the web half uses.
import { IDBFactory } from 'fake-indexeddb';
import { vi } from 'vitest';
import type {
  BackgroundFetchManager,
  BackgroundFetchRegistration,
} from '../store/index.ts';
import { PING } from '../store/index.ts';

/** Cache Storage that keeps bodies as bytes. */
export class FakeCaches {
  readonly caches = new Map<string, Map<string, Response>>();
  async open(name: string) {
    let entries = this.caches.get(name);
    if (entries === undefined) {
      entries = new Map();
      this.caches.set(name, entries);
    }
    const store = entries;
    const key = (request: RequestInfo | URL) =>
      typeof request === 'string'
        ? request
        : 'url' in request
          ? request.url
          : request.href;
    return {
      put: async (request: RequestInfo | URL, response: Response) => {
        const body = await response.arrayBuffer();
        store.set(
          key(request),
          new Response(body, {
            status: response.status,
            headers: response.headers,
          }),
        );
      },
      match: async (request: RequestInfo | URL) =>
        store.get(key(request))?.clone(),
      delete: async (request: RequestInfo | URL) => store.delete(key(request)),
    } as unknown as Cache;
  }
  async text(id: string): Promise<string | undefined> {
    const entries = this.caches.get('kestack-downloads');
    const response = entries?.get(
      `https://kestack-background-download.invalid/${encodeURIComponent(id)}`,
    );
    return response?.clone().text();
  }
}

/** BroadcastChannel over one in-memory bus; like the real one, a sender never hears itself. */
export const makeBroadcastChannel = () => {
  const open = new Set<FakeBroadcastChannel>();
  class FakeBroadcastChannel {
    onmessage: ((event: { data: unknown }) => void) | null = null;
    constructor(readonly name: string) {
      open.add(this);
    }
    postMessage(data: unknown) {
      const copy = structuredClone(data);
      for (const other of open) {
        if (other !== this && other.name === this.name) {
          queueMicrotask(() => other.onmessage?.({ data: copy }));
        }
      }
    }
    close() {
      open.delete(this);
    }
  }
  return FakeBroadcastChannel;
};

type Listener = (event: Event) => void;

/** A service worker global: records listeners and dispatches extendable events. */
export class FakeWorkerGlobal {
  readonly listeners = new Map<string, Listener[]>();
  readonly opened: string[] = [];
  readonly focused: number[] = [];
  windows = 0;
  readonly registration = { scope: 'https://app.test/' };
  readonly clients = {
    matchAll: async () =>
      Array.from({ length: this.windows }, (_, index) => ({
        focus: async () => this.focused.push(index),
      })),
    openWindow: async (url: string) => this.opened.push(url),
  };
  addEventListener(type: string, listener: Listener) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  /** Dispatches like the browser and resolves when every `waitUntil` settles. */
  async dispatch(type: string, fields: Record<string, unknown>): Promise<void> {
    const waits: Promise<unknown>[] = [];
    const event = Object.assign(new Event(type), fields, {
      waitUntil: (promise: Promise<unknown>) => waits.push(promise),
    });
    for (const listener of this.listeners.get(type) ?? []) listener(event);
    await Promise.allSettled(waits);
  }
}

export interface FakeRegistration extends BackgroundFetchRegistration {
  downloaded: number;
  downloadTotal: number;
  result: BackgroundFetchRegistration['result'];
  failureReason: BackgroundFetchRegistration['failureReason'];
  response: Response | undefined;
  aborted: boolean;
  progress(downloaded: number): void;
}

/** Background Fetch: the test decides when each registration progresses and ends. */
export class FakeBackgroundFetch implements BackgroundFetchManager {
  readonly registrations = new Map<string, FakeRegistration>();
  readonly requests: Request[] = [];
  refuse: Error | undefined;
  /** Never answers `fetch`, as Chrome on Android sometimes does. */
  hang = false;
  constructor(private readonly worker: FakeWorkerGlobal) {}

  async fetch(
    id: string,
    requests: ReadonlyArray<Request>,
  ): Promise<BackgroundFetchRegistration> {
    if (this.refuse !== undefined) throw this.refuse;
    if (this.hang) return new Promise(() => {});
    if (this.registrations.has(id)) throw new TypeError('id in use');
    this.requests.push(...requests);
    const target = new EventTarget();
    const registration = Object.assign(target, {
      id,
      downloaded: 0,
      downloadTotal: 0,
      result: '' as const,
      failureReason: '' as const,
      response: undefined as Response | undefined,
      aborted: false,
      abort: async () => {
        registration.aborted = true;
        registration.result = 'failure';
        registration.failureReason = 'aborted';
        await this.end(registration, 'backgroundfetchabort');
        return true;
      },
      matchAll: async () =>
        registration.response === undefined
          ? []
          : [
              {
                request: requests[0]!,
                responseReady: Promise.resolve(registration.response.clone()),
              },
            ],
      progress: (downloaded: number) => {
        registration.downloaded = downloaded;
        target.dispatchEvent(new Event('progress'));
      },
    }) as unknown as FakeRegistration;
    this.registrations.set(id, registration);
    return registration;
  }
  async get(id: string) {
    return this.registrations.get(id);
  }
  async getIds() {
    return [...this.registrations.keys()];
  }

  /** The browser finished: the worker gets the event, then the registration is gone. */
  async succeed(id: string, response: Response) {
    const registration = this.registrations.get(id)!;
    registration.response = response;
    registration.downloaded = Number(
      response.headers.get('content-length') ?? 0,
    );
    registration.result = 'success';
    await this.end(registration, 'backgroundfetchsuccess');
  }
  async fail(
    id: string,
    reason: FakeRegistration['failureReason'],
    response?: Response,
  ) {
    const registration = this.registrations.get(id)!;
    registration.response = response;
    registration.result = 'failure';
    registration.failureReason = reason;
    await this.end(registration, 'backgroundfetchfail');
  }
  private async end(registration: FakeRegistration, type: string) {
    await this.worker.dispatch(type, {
      registration,
      updateUI: async () => {},
    });
    this.registrations.delete(registration.id);
  }
}

/** A navigator whose service worker answers the plugin's ping when `plugin` is true. */
export const fakeServiceWorker = (
  backgroundFetch: FakeBackgroundFetch,
  options: { plugin: boolean } = { plugin: true },
) => {
  const active = {
    postMessage: (message: { type?: string }, ports: MessagePort[]) => {
      if (options.plugin && message.type === PING) {
        ports[0]?.postMessage({ type: PING });
        ports[0]?.close();
      }
    },
  };
  const registration = { active, backgroundFetch };
  return {
    getRegistration: async () => registration,
    ready: Promise.resolve(registration),
  };
};

/** Fresh browser globals for one test. */
export const installBrowser = (
  options: { navigator?: Record<string, unknown> } = {},
) => {
  const caches = new FakeCaches();
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('caches', caches);
  vi.stubGlobal('BroadcastChannel', makeBroadcastChannel());
  vi.stubGlobal('navigator', options.navigator ?? {});
  return { caches };
};

/** A response whose body the test feeds chunk by chunk. */
export const streamed = (
  headers: Record<string, string> = {},
  status = 200,
) => {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start: (c) => {
      controller = c;
    },
  });
  return {
    response: new Response(body, { status, headers }),
    push: (text: string) => controller.enqueue(new TextEncoder().encode(text)),
    end: () => controller.close(),
  };
};

/** Lets pending promises, IndexedDB requests and timers run. */
export const settle = async (times = 10) => {
  for (let index = 0; index < times; index++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

/** Polls until `check` passes. */
export const eventually = async (
  check: () => Promise<boolean> | boolean,
  tries = 200,
) => {
  for (let index = 0; index < tries; index++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw new Error('condition never held');
};
