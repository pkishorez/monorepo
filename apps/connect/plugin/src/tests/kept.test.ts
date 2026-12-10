import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type {
  PhoneAnswer,
  PhoneAsk,
  PhoneDownload,
  PhoneNews,
} from '@kestack/connect-protocol/forward';
import { keeperAt, type KeptFile } from '../ui/store/tree/kept/kept.ts';
import type { Line } from '../ui/phone/line.ts';
import {
  fileOf,
  PIECE,
  readKept,
  resumeAt,
} from '../ui/store/tree/kept/records.ts';
import type { Writer } from '../ui/store/tree/kept/writer.ts';

const taken = (bytes: Uint8Array) =>
  structuredClone(bytes, { transfer: [bytes.buffer] });

const disk = () => {
  const files = new Map<string, Uint8Array>();
  const writer: Writer = {
    size: async (_, name) => files.get(name)?.byteLength ?? 0,
    write: async (_, name, at, given) => {
      const bytes = taken(given);
      const now = files.get(name) ?? new Uint8Array(0);
      const next = new Uint8Array(
        Math.max(now.byteLength, at + bytes.byteLength),
      );
      next.set(now);
      next.set(bytes, at);
      files.set(name, next);
      return next.byteLength;
    },
    replace: async (_, name, given) => {
      const bytes = taken(given);
      files.set(name, bytes);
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

  const keeping = (over: object = {}) =>
    new TextEncoder().encode(
      JSON.stringify({
        key: 'talk',
        title: 'Talk',
        file: 'talk.mp4',
        path: 'videos/talk.mp4',
        ...over,
      }),
    );

  const keptRecord = (size: number) =>
    new TextEncoder().encode(
      JSON.stringify({ key: 'talk', title: 'Talk', size, file: 'talk.mp4' }),
    );

  const inBrowser = (
    { writer, folder }: ReturnType<typeof disk>,
    fetch: typeof globalThis.fetch,
  ) =>
    keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => folder,
      writer: () => writer,
      line: () => null,
      fetch,
    });

  it('asks for a path with spaces, other letters and % as the Computer reads it', async () => {
    const asked: Array<string> = [];
    const keeper = inBrowser(disk(), async (input) => {
      asked.push(String(input));
      return new Response(bytes(3));
    });
    await Effect.runPromise(
      keeper.keep({ key: 'a', title: 'A', path: 'my clips/100% é.mp4' }),
    );
    await lastOf(keeper, 'a');
    expect(asked).toEqual(['/c/c1/files/my%20clips/100%25%20%C3%A9.mp4']);
  });

  it('in a browser, goes on from where it stopped only for the same version of the file', async () => {
    const body = bytes(100);
    const at = disk();
    at.files.set('talk.mp4', body.slice(0, 40));
    at.files.set('talk.keeping.json', keeping({ version: '"v1"' }));
    const headers: Array<unknown> = [];
    const keeper = inBrowser(at, async (_, init) => {
      headers.push(init?.headers);
      return new Response(body.slice(40), {
        status: 206,
        headers: { 'content-range': 'bytes 40-99/100', etag: '"v1"' },
      });
    });
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    expect(headers).toEqual([{ range: 'bytes=40-', 'if-range': '"v1"' }]);
    expect(at.files.get('talk.mp4')).toEqual(body);
  });

  it('in a browser, starts over when the file changed or its version is not known', async () => {
    const body = bytes(60);
    for (const version of ['"v1"', undefined]) {
      const at = disk();
      at.files.set('talk.mp4', new Uint8Array(80).fill(9));
      at.files.set('talk.keeping.json', keeping({ version }));
      const keeper = inBrowser(
        at,
        async () => new Response(body, { headers: { etag: '"v2"' } }),
      );
      expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
      expect(at.files.get('talk.mp4')).toEqual(body);
    }
  });

  it('writes nothing more once the file is dropped, and keeping it again starts clean', async () => {
    const at = disk();
    const body = bytes(PIECE + 9);
    let go: () => void = () => undefined;
    let calls = 0;
    const keeper = inBrowser(at, async () => {
      calls += 1;
      if (calls > 1) return new Response(body);
      return new Response(
        new ReadableStream<Uint8Array>({
          start: (control) => {
            control.enqueue(new Uint8Array(PIECE).fill(7));
            go = () => {
              control.enqueue(new Uint8Array(9).fill(7));
              control.close();
            };
          },
        }),
      );
    });
    const file = { key: 'talk', title: 'Talk', path: 'videos/talk.mp4' };
    await Effect.runPromise(keeper.keep(file));
    while (at.files.get('talk.mp4')?.byteLength !== PIECE)
      await new Promise((done) => setTimeout(done, 1));
    const dropped = Effect.runPromise(keeper.drop('talk'));
    go();
    await dropped;
    expect([...at.files.keys()]).toEqual([]);
    await Effect.runPromise(keeper.keep(file));
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    expect(at.files.get('talk.mp4')).toEqual(body);
  });

  it('forgets a file the Computer no longer has, so it is not tried for ever', async () => {
    const at = disk();
    at.files.set('talk.keeping.json', keeping());
    const keeper = inBrowser(at, async () => new Response('', { status: 404 }));
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Failed' });
    expect([...at.files.keys()]).toEqual([]);
  });

  const phoneWith = (downloads: ReadonlyArray<PhoneDownload>) => {
    let held = downloads;
    const asks: Array<PhoneAsk> = [];
    const line: Line = {
      offers: async () => ({
        feel: false,
        notify: false,
        download: true,
        links: false,
      }),
      hear: () => () => undefined,
      ask: async (ask): Promise<PhoneAnswer | null> => {
        asks.push(ask);
        if (ask._tag === 'Downloads')
          return { _tag: 'Downloads', downloads: held };
        if (ask._tag === 'Remove')
          held = held.filter(({ id }) => id !== ask.id);
        if (ask._tag === 'Download')
          held = [
            ...held,
            {
              id: ask.id,
              state: 'done',
              received: 5,
              total: 5,
              error: null,
            },
          ];
        return ask._tag === 'Read'
          ? { _tag: 'Piece', bytes: bytes(5), eof: true }
          : { _tag: 'Done' };
      },
    };
    return { asks, line, left: () => held.map(({ id }) => id) };
  };

  const download = (
    id: string,
    state: PhoneDownload['state'] = 'done',
  ): PhoneDownload => ({ id, state, received: 5, total: 5, error: null });

  const inApps = ({ writer, folder }: ReturnType<typeof disk>, line: Line) =>
    keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => folder,
      writer: () => writer,
      line: () => line,
      fetch: async () => Response.json({ url: 'https://x/t', until: 1 }),
    });

  it('in the apps, has the phone delete copies that are kept already or that nothing asks for', async () => {
    const at = disk();
    at.files.set('talk.mp4', bytes(5));
    at.files.set('talk.json', keptRecord(5));
    at.files.set('talk.keeping.json', keeping());
    const phone = phoneWith([
      download('c1/talk'),
      download('c1/forgotten'),
      download('c2/other'),
    ]);
    const keeper = inApps(at, phone.line);
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    while (phone.left().length > 1)
      await new Promise((done) => setTimeout(done, 1));
    expect(phone.left()).toEqual(['c2/other']);
    expect([...at.files.keys()].sort()).toEqual(['talk.json', 'talk.mp4']);
    expect(phone.asks.some(({ _tag }) => _tag === 'Read')).toBe(false);
  });

  it('in the apps, downloads again with a fresh link when the phone’s download had failed', async () => {
    const at = disk();
    at.files.set('talk.keeping.json', keeping());
    const phone = phoneWith([download('c1/talk', 'failed')]);
    const keeper = inApps(at, phone.line);
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    expect(phone.asks.map(({ _tag }) => _tag)).toContain('Download');
    expect(at.files.get('talk.mp4')).toEqual(bytes(5));
  });
});
