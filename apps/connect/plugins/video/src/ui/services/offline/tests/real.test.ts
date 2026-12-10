import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Effect, Layer, Option, Stream } from 'effect';
import { Files, type FilesAt } from '@kestack/connect-plugin/ui';
import { Offline } from '../contract/index.ts';
import { layer } from '../real/index.ts';

class MemoryFile {
  constructor(
    readonly folder: MemoryFolder,
    readonly name: string,
  ) {}
  async getFile() {
    const bytes = this.folder.files.get(this.name);
    if (bytes === undefined) throw new DOMException('gone', 'NotFoundError');
    return new File([bytes as Uint8Array<ArrayBuffer>], this.name);
  }
  async createWritable() {
    const { folder, name } = this;
    folder.files.set(name, new Uint8Array());
    const append = (chunk: Uint8Array) => {
      const now = folder.files.get(name) ?? new Uint8Array();
      const next = new Uint8Array(now.byteLength + chunk.byteLength);
      next.set(now);
      next.set(chunk, now.byteLength);
      folder.files.set(name, next);
    };
    return {
      write: async (data: Uint8Array | string) =>
        append(
          typeof data === 'string' ? new TextEncoder().encode(data) : data,
        ),
      close: async () => undefined,
      abort: async () => undefined,
    };
  }
}

class MemoryFolder {
  readonly files = new Map<string, Uint8Array>();
  async getFileHandle(name: string, options?: { create?: boolean }) {
    if (!this.files.has(name)) {
      if (options?.create !== true)
        throw new DOMException('missing', 'NotFoundError');
      this.files.set(name, new Uint8Array());
    }
    return new MemoryFile(this, name);
  }
  async removeEntry(name: string) {
    if (!this.files.delete(name))
      throw new DOMException('missing', 'NotFoundError');
  }
  async *keys() {
    yield* this.files.keys();
  }
  text(name: string) {
    const bytes = this.files.get(name);
    return bytes === undefined ? null : new TextDecoder().decode(bytes);
  }
  put(name: string, text: string) {
    this.files.set(name, new TextEncoder().encode(text));
  }
}

const VIDEO = new Uint8Array(1000).fill(7);

const streamed = (parts: ReadonlyArray<Uint8Array>, failAfter?: number) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      parts.forEach((part, index) => {
        if (index === failAfter) controller.error(new Error('cut off'));
        else controller.enqueue(part);
      });
      if (failAfter === undefined) controller.close();
    },
  });

const run = <A, E>(
  folder: MemoryFolder | null,
  program: Effect.Effect<A, E, Offline>,
) => {
  const at = { directory: Effect.succeed(folder) } as unknown as FilesAt;
  return Effect.runPromise(
    program.pipe(
      Effect.provide(layer),
      Effect.provide(Layer.succeed(Files, { at: () => at })),
    ),
  );
};

const copiesNow = Effect.flatMap(Offline, (offline) =>
  Stream.runHead(offline.copies('pc')).pipe(Effect.map(Option.getOrThrow)),
);

const keep = (key: string) =>
  Effect.flatMap(Offline, (offline) =>
    offline.keep({ computer: 'pc', key, title: `Title ${key}`, url: '/v' }),
  );

beforeEach(() => {
  vi.stubGlobal('FileSystemFileHandle', MemoryFile);
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(streamed([VIDEO.slice(0, 600), VIDEO.slice(600)]), {
          headers: { 'content-length': String(VIDEO.byteLength) },
        }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('offline copies kept in the folder', () => {
  it('keeps a video with its record beside it', async () => {
    const folder = new MemoryFolder();
    const copies = await run(folder, Effect.andThen(keep('a:1'), copiesNow));
    expect(copies).toEqual([
      {
        key: 'a:1',
        title: 'Title a:1',
        state: 'kept',
        progress: 1,
        size: 1000,
      },
    ]);
    expect(folder.files.get('a_1.mp4')?.byteLength).toBe(1000);
    expect(JSON.parse(folder.text('a_1.json')!)).toEqual({
      key: 'a:1',
      title: 'Title a:1',
      size: 1000,
    });
  });

  it('finds kept copies again after a relaunch', async () => {
    const folder = new MemoryFolder();
    await run(folder, keep('a:1'));
    const copies = await run(folder, copiesNow);
    expect(copies.map(({ key, state }) => [key, state])).toEqual([
      ['a:1', 'kept'],
    ]);
    const src = await run(
      folder,
      Effect.flatMap(Offline, (offline) =>
        offline.open({ computer: 'pc', key: 'a:1' }),
      ),
    );
    expect(src.startsWith('blob:')).toBe(true);
  });

  it('cleans up a download that died, a record without its video, and a broken record', async () => {
    const folder = new MemoryFolder();
    folder.files.set('died.mp4', VIDEO.slice(0, 300));
    folder.put(
      'lost.json',
      JSON.stringify({ key: 'lost', title: 'L', size: 5 }),
    );
    folder.put('broken.json', '{not json');
    folder.files.set('broken.mp4', VIDEO);
    folder.files.set('short.mp4', VIDEO.slice(0, 10));
    folder.put(
      'short.json',
      JSON.stringify({ key: 'short', title: 'S', size: 1000 }),
    );
    folder.put('notes.txt', 'not ours');
    expect(await run(folder, copiesNow)).toEqual([]);
    expect([...folder.files.keys()]).toEqual(['notes.txt']);
  });

  it('leaves nothing behind when a download is cut off', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () => new Response(streamed([VIDEO.slice(0, 600), VIDEO], 1)),
      ),
    );
    const folder = new MemoryFolder();
    const [failed, copies] = await run(
      folder,
      Effect.all([Effect.flip(keep('a:1')), copiesNow]),
    );
    expect(failed.why).toBe('cut off');
    expect(copies).toEqual([]);
    expect(folder.files.size).toBe(0);
  });

  it('removes the video and its record', async () => {
    const folder = new MemoryFolder();
    const copies = await run(
      folder,
      keep('a:1').pipe(
        Effect.andThen(
          Effect.flatMap(Offline, (offline) =>
            offline.remove({ computer: 'pc', key: 'a:1' }),
          ),
        ),
        Effect.andThen(copiesNow),
      ),
    );
    expect(copies).toEqual([]);
    expect(folder.files.size).toBe(0);
  });
});

describe('offline copies where the browser cannot keep files', () => {
  it('says so when there is no folder', async () => {
    const [failed, copies] = await run(
      null,
      Effect.all([Effect.flip(keep('a:1')), copiesNow]),
    );
    expect(failed.why).toBe('This browser can’t keep videos');
    expect(copies).toEqual([]);
  });

  it('says so when files cannot be written', async () => {
    vi.stubGlobal('FileSystemFileHandle', class {});
    const folder = new MemoryFolder();
    const failed = await run(folder, Effect.flip(keep('a:1')));
    expect(failed.why).toBe('This browser can’t keep videos');
    expect(folder.files.size).toBe(0);
  });
});
