import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Effect, Layer, Option, Stream, SubscriptionRef } from 'effect';
import {
  Files,
  type FilesAt,
  KeepFailed,
  type KeptFile,
  type ToKeep,
} from '@kestack/connect-plugin/ui';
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

type Ending = 'kept' | 'failed' | 'never';

const keeperIn = (
  folder: MemoryFolder | null,
  ending: Ending = 'kept',
  seen: Array<string> = [],
) => {
  const list = Effect.runSync(
    SubscriptionRef.make<ReadonlyArray<KeptFile>>([]),
  );
  const asked: Array<ToKeep> = [];
  const dropped: Array<string> = [];
  const shown = (file: KeptFile) =>
    SubscriptionRef.update(list, (now) => [
      ...now.filter((each) => each.key !== file.key),
      file,
    ]);
  const at: FilesAt = {
    directory: Effect.succeed(
      folder as unknown as FileSystemDirectoryHandle | null,
    ),
    keep: (file) =>
      Effect.gen(function* () {
        asked.push(file);
        yield* shown({ _tag: 'Keeping', ...file, progress: 0.5 });
        if (ending === 'never') return;
        yield* Effect.forkDetach(
          shown(
            ending === 'kept'
              ? { _tag: 'Kept', key: file.key, title: file.title, size: 1000 }
              : {
                  _tag: 'Failed',
                  key: file.key,
                  title: file.title,
                  why: 'cut off',
                },
          ),
        );
      }),
    kept: Stream.suspend(() => {
      seen.push(
        folder === null ? 'kept' : `kept ${folder.text('a_1.json') ?? ''}`,
      );
      return SubscriptionRef.changes(list);
    }),
    get: (key) =>
      Effect.flatMap(SubscriptionRef.get(list), (now) =>
        now.some((each) => each.key === key && each._tag === 'Kept')
          ? Effect.succeed(new File([VIDEO], key))
          : Effect.fail(new KeepFailed({ why: 'This file is not kept here' })),
      ),
    drop: (key) =>
      Effect.andThen(
        Effect.sync(() => dropped.push(key)),
        SubscriptionRef.update(list, (now) =>
          now.filter((each) => each.key !== key),
        ),
      ),
  };
  return { at, asked, dropped, list };
};

const run = <A, E>(at: FilesAt, program: Effect.Effect<A, E, Offline>) =>
  Effect.runPromise(
    program.pipe(
      Effect.provide(layer),
      Effect.provide(Layer.succeed(Files, { at: () => at })),
    ),
  );

const copiesNow = Effect.flatMap(Offline, (offline) =>
  Stream.runHead(offline.copies('pc')).pipe(Effect.map(Option.getOrThrow)),
);

const keep = (key: string, url = '/c/pc/files/videos/a%201.mp4') =>
  Effect.flatMap(Offline, (offline) =>
    offline.keep({ computer: 'pc', key, title: `Title ${key}`, url }),
  );

beforeEach(() => {
  vi.stubGlobal('FileSystemFileHandle', MemoryFile);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('offline copies kept through the kit', () => {
  it('keeps the file the video’s address names, and ends once it is kept', async () => {
    const { at, asked } = keeperIn(new MemoryFolder());
    const copies = await run(at, Effect.andThen(keep('a:1'), copiesNow));
    expect(asked).toEqual([
      { key: 'a:1', title: 'Title a:1', path: 'videos/a 1.mp4' },
    ]);
    expect(copies).toEqual([
      {
        key: 'a:1',
        title: 'Title a:1',
        state: 'kept',
        progress: 1,
        size: 1000,
      },
    ]);
  });

  it('shows a copy still on its way with its progress', async () => {
    const { at: busy } = keeperIn(new MemoryFolder(), 'never');
    const copies = await run(
      busy,
      Effect.andThen(
        Effect.forkDetach(keep('a:1')),
        Effect.andThen(Effect.sleep('5 millis'), copiesNow),
      ),
    );
    expect(copies).toEqual([
      {
        key: 'a:1',
        title: 'Title a:1',
        state: 'keeping',
        progress: 0.5,
        size: null,
      },
    ]);
  });

  it('fails with why when the copy fails, and leaves nothing shown', async () => {
    const { at, dropped } = keeperIn(new MemoryFolder(), 'failed');
    const [failed, copies] = await run(
      at,
      Effect.all([Effect.flip(keep('a:1')), copiesNow]),
    );
    expect(failed.why).toBe('cut off');
    expect(dropped).toEqual(['a:1']);
    expect(copies).toEqual([]);
  });

  it('refuses a video that has no file on its Computer', async () => {
    const { at, asked } = keeperIn(new MemoryFolder());
    const failed = await run(at, Effect.flip(keep('a:1', '')));
    expect(failed.why).toBe('This video has no file on its Computer yet');
    expect(asked).toEqual([]);
  });

  it('opens and removes a kept copy', async () => {
    const { at, dropped } = keeperIn(new MemoryFolder());
    const src = await run(
      at,
      keep('a:1').pipe(
        Effect.andThen(
          Effect.flatMap(Offline, (offline) =>
            offline.open({ computer: 'pc', key: 'a:1' }),
          ),
        ),
      ),
    );
    expect(src.startsWith('blob:')).toBe(true);
    await run(
      at,
      Effect.flatMap(Offline, (offline) =>
        offline.remove({ computer: 'pc', key: 'a:1' }),
      ),
    );
    expect(dropped).toEqual(['a:1']);
  });
});

describe('copies kept before the kit kept them', () => {
  it('gives an old copy the name of its file before the kit looks', async () => {
    const folder = new MemoryFolder();
    folder.files.set('a_1.mp4', VIDEO);
    folder.put(
      'a_1.json',
      JSON.stringify({ key: 'a:1', title: 'Old', size: 1000 }),
    );
    const seen: Array<string> = [];
    const { at } = keeperIn(folder, 'kept', seen);
    await run(at, copiesNow);
    expect(JSON.parse(folder.text('a_1.json')!)).toEqual({
      key: 'a:1',
      title: 'Old',
      size: 1000,
      file: 'a_1.mp4',
    });
    expect(seen[0]).toContain('"file":"a_1.mp4"');
  });

  it('leaves a record alone when its video is missing or the wrong size', async () => {
    const folder = new MemoryFolder();
    folder.files.set('a_1.mp4', VIDEO.slice(0, 10));
    const old = JSON.stringify({ key: 'a:1', title: 'Old', size: 1000 });
    folder.put('a_1.json', old);
    folder.put('b.json', JSON.stringify({ key: 'b', title: 'B', size: 5 }));
    const { at } = keeperIn(folder);
    await run(at, copiesNow);
    expect(folder.text('a_1.json')).toBe(old);
    expect(JSON.parse(folder.text('b.json')!).file).toBeUndefined();
  });
});
