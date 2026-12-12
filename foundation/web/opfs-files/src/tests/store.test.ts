import { describe, expect, it } from 'vitest';
import {
  holdLock,
  memoryFileStore,
  openOpfsFolder,
  type OpfsWriter,
} from '../index.ts';

const enc = (text: string) => new TextEncoder().encode(text);

const fakeOpfs = () => {
  const files = new Map<string, Uint8Array<ArrayBuffer>>();
  const writer: OpfsWriter = {
    size: async (_folder, name) => files.get(name)?.byteLength ?? 0,
    write: async (_folder, name, at, bytes) => {
      const prev = files.get(name) ?? new Uint8Array(0);
      const next = new Uint8Array(Math.max(prev.byteLength, at + bytes.length));
      next.set(prev, 0);
      next.set(bytes, at);
      files.set(name, next);
      return next.byteLength;
    },
    replace: async (_folder, name, bytes) => {
      const next = new Uint8Array(bytes.byteLength);
      next.set(bytes);
      files.set(name, next);
      return next.byteLength;
    },
  };
  const directory = {
    getFileHandle: async (name: string) => {
      if (!files.has(name)) throw new Error('NotFoundError');
      return {
        getFile: async () => new File([files.get(name)!], name),
      };
    },
    removeEntry: async (name: string) => {
      files.delete(name);
    },
    keys: async function* () {
      for (const name of files.keys()) yield name;
    },
  } as unknown as FileSystemDirectoryHandle;

  return { files, writer, directory };
};

describe('@kestack/opfs-files', () => {
  it('writes chunks at offsets, reads back as File and text, and tracks usage', async () => {
    const store = memoryFileStore(['downloads']);
    expect(await store.size('clip.bin')).toBe(0);

    await store.writeChunk('clip.bin', 0, enc('hello '));
    await store.writeChunk('clip.bin', 6, enc('world'));

    expect(await store.size('clip.bin')).toBe(11);
    expect(await store.readText('clip.bin')).toBe('hello world');

    const file = await store.openFile('clip.bin', 'text/plain');
    expect(file).not.toBeNull();
    expect(file?.type).toBe('text/plain');
    expect(await file?.text()).toBe('hello world');
    expect(await store.usage()).toBe(11);
    expect(await store.list()).toEqual(['clip.bin']);

    await store.replace('clip.bin', enc('short'));
    expect(await store.size('clip.bin')).toBe(5);
    expect(await store.readText('clip.bin')).toBe('short');

    await store.remove('clip.bin');
    expect(await store.openFile('clip.bin')).toBeNull();
    expect(await store.usage()).toBe(0);
  });

  it('operates over a custom OPFS directory and Worker writer', async () => {
    const fake = fakeOpfs();
    const store = openOpfsFolder(['kestack', 'downloads'], {
      directory: async () => fake.directory,
      writer: () => fake.writer,
    });

    await store.writeChunk('video.mp4', 0, enc('part1-'));
    await store.writeChunk('video.mp4', 6, enc('part2'));
    expect(await store.size('video.mp4')).toBe(11);

    const file = await store.openFile('video.mp4', 'video/mp4');
    expect(file?.type).toBe('video/mp4');
    expect(await file?.text()).toBe('part1-part2');

    expect(await store.usage()).toBe(11);
    await store.remove('video.mp4');
    expect(await store.list()).toEqual([]);
  });

  it('serializes concurrent work under holdLock', async () => {
    const order: string[] = [];
    const first = holdLock('opfs-test-lock', async () => {
      order.push('a:start');
      await new Promise((done) => setTimeout(done, 15));
      order.push('a:end');
    });
    const second = holdLock('opfs-test-lock', async () => {
      order.push('b:start');
      order.push('b:end');
    });
    await Promise.all([first, second]);
    expect(order).toEqual(['a:start', 'a:end', 'b:start', 'b:end']);
  });
});
