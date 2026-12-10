import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type {
  PhoneAnswer,
  PhoneAsk,
  PhoneDownload,
  PhoneNews,
} from '@kestack/connect-protocol/forward';
import {
  keeperAt,
  type KeptFile,
  type Line,
} from '../ui/store/tree/kept/kept.ts';
import {
  fileOf,
  PIECE,
  readKept,
  resumeAt,
} from '../ui/store/tree/kept/records.ts';
import type { Writer } from '../ui/store/tree/kept/writer.ts';

const disk = () => {
  const files = new Map<string, Uint8Array>();
  const writer: Writer = {
    size: async (_, name) => files.get(name)?.byteLength ?? 0,
    write: async (_, name, at, bytes) => {
      const now = files.get(name) ?? new Uint8Array(0);
      const next = new Uint8Array(
        Math.max(now.byteLength, at + bytes.byteLength),
      );
      next.set(now);
      next.set(bytes, at);
      files.set(name, next);
      return next.byteLength;
    },
    replace: async (_, name, bytes) => {
      files.set(name, bytes.slice());
      return bytes.byteLength;
    },
  };
  const folder = {
    getFileHandle: async (name: string) => {
      const bytes = files.get(name);
      if (bytes === undefined) throw new Error('NotFound');
      return { getFile: async () => new File([bytes.slice()], name) };
    },
    removeEntry: async (name: string) => void files.delete(name),
    keys: async function* () {
      yield* Array.from(files.keys());
    },
  } as unknown as FileSystemDirectoryHandle;
  return { files, writer, folder };
};

const bytes = (size: number) =>
  Uint8Array.from({ length: size }, (_, at) => at % 251);

const lastOf = (keeper: ReturnType<typeof keeperAt>, key: string) =>
  Effect.runPromise(
    keeper.kept.pipe(
      Stream.map((list) => list.find((each) => each.key === key)),
      Stream.filter(
        (file): file is KeptFile =>
          file !== undefined && file._tag !== 'Keeping',
      ),
      Stream.runHead,
      Effect.map((found) => (found._tag === 'Some' ? found.value : null)),
      Effect.timeout('2 seconds'),
    ),
  );

describe('keeping a file on this device', () => {
  it('names the file after its key and the path’s kind, and goes on from the last whole piece', () => {
    expect(fileOf('c1:talk/one', 'videos/Talk.MP4')).toBe('c1_talk_one.mp4');
    expect(fileOf('k', 'notes/readme')).toBe('k.bin');
    expect(resumeAt(PIECE * 3 + 17)).toBe(PIECE * 3);
  });

  it('in a browser, streams it from the Computer, writes the record last, and gives it back to play', async () => {
    const { files, writer, folder } = disk();
    const body = bytes(PIECE + 1000);
    const asked: Array<string> = [];
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => folder,
      writer: () => writer,
      line: () => null,
      fetch: async (input) => {
        asked.push(String(input));
        return new Response(body, {
          headers: { 'content-length': String(body.byteLength) },
        });
      },
    });
    await Effect.runPromise(
      keeper.keep({ key: 'talk', title: 'Talk', path: 'videos/talk.mp4' }),
    );
    expect(await lastOf(keeper, 'talk')).toEqual({
      _tag: 'Kept',
      key: 'talk',
      title: 'Talk',
      size: body.byteLength,
    });
    expect(asked).toEqual(['/c/c1/files/videos/talk.mp4']);
    expect(readKept(new TextDecoder().decode(files.get('talk.json')))).toEqual({
      key: 'talk',
      title: 'Talk',
      size: body.byteLength,
      file: 'talk.mp4',
    });
    expect(files.has('talk.keeping.json')).toBe(false);
    const got = await Effect.runPromise(keeper.get('talk'));
    expect(got.size).toBe(body.byteLength);
    await Effect.runPromise(keeper.drop('talk'));
    expect([...files.keys()]).toEqual([]);
  });

  it('in a browser, says why when the Computer refuses, and keeps nothing it cannot finish', async () => {
    const { writer, folder } = disk();
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => folder,
      writer: () => writer,
      line: () => null,
      fetch: async () => new Response('no', { status: 403 }),
    });
    await Effect.runPromise(
      keeper.keep({ key: 'a', title: 'A', path: 'a.mp4' }),
    );
    expect(await lastOf(keeper, 'a')).toMatchObject({
      _tag: 'Failed',
      why: 'The Computer answered 403, so nothing was kept',
    });
    expect((await Effect.runPromise(Effect.flip(keeper.get('a')))).why).toBe(
      'This file is not kept here',
    );
  });

  it('fails to keep where the browser cannot write files', async () => {
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => null,
      writer: () => null,
      line: () => null,
      fetch: globalThis.fetch,
    });
    const failed = await Effect.runPromise(
      Effect.flip(keeper.keep({ key: 'a', title: 'A', path: 'a.mp4' })),
    );
    expect(failed.why).toBe('This browser can’t keep files');
  });

  it('in the apps, asks the phone to download a signed link, then moves it in pieces from where a killed page stopped, and lets the phone forget it', async () => {
    const { files, writer, folder } = disk();
    const body = bytes(PIECE * 2 + 5);
    files.set('talk.mp4', body.slice(0, PIECE + 10));
    files.set(
      'talk.keeping.json',
      new TextEncoder().encode(
        JSON.stringify({
          key: 'talk',
          title: 'Talk',
          file: 'talk.mp4',
          path: 'videos/talk.mp4',
        }),
      ),
    );
    const asks: Array<PhoneAsk> = [];
    const listeners = new Set<(news: PhoneNews) => void>();
    const done: PhoneDownload = {
      id: 'c1/talk',
      state: 'done',
      received: body.byteLength,
      total: body.byteLength,
      error: null,
    };
    const line: Line = {
      offers: async () => ({
        feel: true,
        notify: true,
        download: true,
        links: true,
      }),
      hear: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      ask: async (ask): Promise<PhoneAnswer | null> => {
        asks.push(ask);
        if (ask._tag === 'Downloads')
          return { _tag: 'Downloads', downloads: [done] };
        if (ask._tag === 'Read')
          return {
            _tag: 'Piece',
            bytes: body.slice(ask.offset, ask.offset + ask.length),
            eof: ask.offset + ask.length >= body.byteLength,
          };
        return { _tag: 'Done' };
      },
    };
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => folder,
      writer: () => writer,
      line: () => line,
      fetch: async () => {
        throw new Error('no fetch while the phone downloads');
      },
    });
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    const reads = asks.flatMap((ask) =>
      ask._tag === 'Read' ? [ask.offset] : [],
    );
    expect(reads).toEqual([PIECE, PIECE * 2]);
    expect(files.get('talk.mp4')).toEqual(body);
    expect(asks.at(-1)).toEqual({ _tag: 'Remove', id: 'c1/talk' });
  });

  it('in the apps, starts the phone’s download with a link Cloud signs for that one file', async () => {
    const { writer, folder } = disk();
    const asks: Array<PhoneAsk> = [];
    const linkAsks: Array<unknown> = [];
    const line: Line = {
      offers: async () => ({
        feel: false,
        notify: false,
        download: true,
        links: false,
      }),
      hear: () => () => undefined,
      ask: async (ask) => {
        asks.push(ask);
        return ask._tag === 'Downloads'
          ? { _tag: 'Downloads', downloads: [] }
          : ask._tag === 'Download'
            ? { _tag: 'Refused', why: 'No room on this phone' }
            : { _tag: 'Done' };
      },
    };
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => folder,
      writer: () => writer,
      line: () => line,
      fetch: async (input, init) => {
        linkAsks.push([String(input), init?.method, init?.body]);
        return Response.json({ url: 'https://x/connect/file/t', until: 1 });
      },
    });
    await Effect.runPromise(
      keeper.keep({ key: 'a', title: 'A', path: 'a.mp4' }),
    );
    expect(await lastOf(keeper, 'a')).toMatchObject({
      _tag: 'Failed',
      why: 'No room on this phone',
    });
    expect(linkAsks).toEqual([
      [
        '/connect/link',
        'POST',
        JSON.stringify({ computer: 'c1', path: 'a.mp4' }),
      ],
    ]);
    expect(asks).toContainEqual({
      _tag: 'Download',
      id: 'c1/a',
      url: 'https://x/connect/file/t',
      title: 'A',
    });
  });
});
