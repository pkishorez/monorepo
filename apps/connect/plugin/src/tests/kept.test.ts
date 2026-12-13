import {
  Context,
  Effect,
  Exit,
  Fiber,
  Layer,
  Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import {
  HostRefused,
  type PhoneDownload,
} from '@kestack/connect-protocol/frame';
import { Host, type HostService } from '../ui/services/host/contract/index.ts';
import { fakeHost } from '../ui/services/host/fake/index.ts';
import { keeperAt as scopedKeeperAt } from '../ui/store/tree/kept/kept.ts';
import { diskAt } from '../ui/store/tree/kept/services/disk/real/index.ts';
import {
  fileOf,
  type KeptFile,
  PIECE,
  type Place,
  readKept,
  resumeAt,
  type Writer,
} from '../ui/store/tree/kept/shared/index.ts';

const keeperAt = (place: Place) =>
  Effect.runSync(
    Scope.provide(Effect.runSync(Scope.make()))(scopedKeeperAt(place)),
  );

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
      host: () => null,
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
      host: () => null,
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
      host: () => null,
      fetch: globalThis.fetch,
    });
    const failed = await Effect.runPromise(
      Effect.flip(keeper.keep({ key: 'a', title: 'A', path: 'a.mp4' })),
    );
    expect(failed.why).toBe('This browser can’t keep files');
  });

  it('links a file by its door path on the web, and by a signed link on a page the app serves', async () => {
    const asked: Array<{ path: string; body: string }> = [];
    const place = {
      computer: 'my mac',
      folder: ['x'],
      directory: async () => null,
      writer: () => null,
      host: () => null,
      fetch: async (path: string, init?: RequestInit) => {
        asked.push({ path, body: String(init?.body) });
        return Response.json({
          url: 'https://library-plugin.example/connect/file/t.s',
          until: 1,
        });
      },
    };
    expect(await Effect.runPromise(keeperAt(place).link('talks/a b.mp4'))).toBe(
      '/c/my%20mac/files/talks/a%20b.mp4',
    );
    expect(asked).toEqual([]);
    expect(
      await Effect.runPromise(
        keeperAt({ ...place, onLocalPage: true }).link('talks/a b.mp4'),
      ),
    ).toBe('https://library-plugin.example/connect/file/t.s');
    expect(asked).toEqual([
      {
        path: '/connect/link',
        body: JSON.stringify({ computer: 'my mac', path: 'talks/a b.mp4' }),
      },
    ]);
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
    const reads: Array<number> = [];
    const removed: Array<string> = [];
    const done: PhoneDownload = {
      id: 'c1/talk',
      state: 'done',
      received: body.byteLength,
      total: body.byteLength,
      error: null,
    };
    const { layer, host } = fakeHost({
      framed: true,
      offers: { feel: true, notify: true, download: true, links: true },
      onReadDownload: ({ offset, length }) =>
        Effect.sync(() => {
          reads.push(offset);
          return {
            bytes: body.slice(offset, offset + length),
            eof: offset + length >= body.byteLength,
          };
        }),
    });
    Effect.runSync(host.setDownload(done));
    const service: HostService = {
      ...Effect.runSync(
        Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
      ),
      removeDownload: (id) => Effect.sync(() => void removed.push(id)),
    };
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => folder,
      writer: () => writer,
      host: () => service,
      fetch: async () => {
        throw new Error('no fetch while the phone downloads');
      },
    });
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    expect(reads).toEqual([PIECE, PIECE * 2]);
    expect(files.get('talk.mp4')).toEqual(body);
    expect(removed).toEqual(['c1/talk']);
  });

  it('in the apps, starts the phone’s download with a link Cloud signs for that one file', async () => {
    const { writer, folder } = disk();
    const linkAsks: Array<unknown> = [];
    const started: Array<unknown> = [];
    const { layer } = fakeHost({
      framed: true,
      offers: { feel: false, notify: false, download: true, links: false },
      onDownload: (input) => {
        started.push(input);
        return Effect.fail(new HostRefused({ why: 'No room on this phone' }));
      },
    });
    const service = Effect.runSync(
      Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
    );
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => folder,
      writer: () => writer,
      host: () => service,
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
    expect(started).toContainEqual({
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
      host: () => null,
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
    let held = [...downloads];
    const called: Array<string> = [];
    const { layer, host } = fakeHost({
      framed: true,
      offers: { feel: false, notify: false, download: true, links: false },
      onDownload: ({ id }) =>
        Effect.sync(() => {
          called.push('Download');
          const next: PhoneDownload = {
            id,
            state: 'done',
            received: 5,
            total: 5,
            error: null,
          };
          held = [...held.filter((each) => each.id !== id), next];
          Effect.runSync(host.setDownload(next));
        }),
      onReadDownload: () =>
        Effect.sync(() => {
          called.push('Read');
          return { bytes: bytes(5), eof: true };
        }),
    });
    for (const each of downloads) Effect.runSync(host.setDownload(each));
    const base = Effect.runSync(
      Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
    );
    const service: HostService = {
      ...base,
      removeDownload: (id) =>
        Effect.andThen(
          Effect.sync(() => {
            called.push('Remove');
            held = held.filter((each) => each.id !== id);
          }),
          base.removeDownload(id),
        ),
    };
    return { called, service, left: () => held.map(({ id }) => id) };
  };

  const download = (
    id: string,
    state: PhoneDownload['state'] = 'done',
  ): PhoneDownload => ({ id, state, received: 5, total: 5, error: null });

  const inApps = (
    { writer, folder }: ReturnType<typeof disk>,
    service: HostService,
  ) =>
    keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => folder,
      writer: () => writer,
      host: () => service,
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
    const keeper = inApps(at, phone.service);
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    while (phone.left().length > 1)
      await new Promise((done) => setTimeout(done, 1));
    expect(phone.left()).toEqual(['c2/other']);
    expect([...at.files.keys()].sort()).toEqual(['talk.json', 'talk.mp4']);
    expect(phone.called).not.toContain('Read');
  });

  it('in the apps, downloads again with a fresh link when the phone’s download had failed', async () => {
    const at = disk();
    at.files.set('talk.keeping.json', keeping());
    const phone = phoneWith([download('c1/talk', 'failed')]);
    const keeper = inApps(at, phone.service);
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    expect(phone.called).toContain('Download');
    expect(at.files.get('talk.mp4')).toEqual(bytes(5));
  });

  it('waits to resume a leftover keep until the Computer is reachable, then finishes cleanly', async () => {
    const at = disk();
    at.files.set('talk.keeping.json', keeping());
    const phone = phoneWith([download('c1/talk', 'failed')]);
    const reachable = Effect.runSync(SubscriptionRef.make(false));
    let linked = 0;
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => at.folder,
      writer: () => at.writer,
      host: () => phone.service,
      fetch: async () => {
        linked += 1;
        return Response.json({ url: 'https://x/t', until: 1 });
      },
      reachable: SubscriptionRef.changes(reachable),
    });
    const first = await Effect.runPromise(Stream.runHead(keeper.kept));
    await new Promise((done) => setTimeout(done, 25));
    expect(first._tag === 'Some' ? first.value : []).toEqual([]);
    expect(linked).toBe(0);
    expect(phone.called).toEqual([]);
    Effect.runSync(SubscriptionRef.set(reachable, true));
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    expect(linked).toBe(1);
    expect(phone.called).toContain('Download');
  });

  it('still moves an already finished phone download into storage while the Computer is offline', async () => {
    const at = disk();
    at.files.set('talk.keeping.json', keeping());
    const phone = phoneWith([download('c1/talk', 'done')]);
    const reachable = Effect.runSync(SubscriptionRef.make(false));
    let linked = 0;
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () => at.folder,
      writer: () => at.writer,
      host: () => phone.service,
      fetch: async () => {
        linked += 1;
        return Response.json({ url: 'https://x/t', until: 1 });
      },
      reachable: SubscriptionRef.changes(reachable),
    });
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    expect(linked).toBe(0);
    expect(phone.called).toContain('Read');
    expect(phone.called).not.toContain('Download');
  });

  it('stops writing once the account it belongs to is closed', async () => {
    const at = disk();
    let go: () => void = () => undefined;
    const scope = Effect.runSync(Scope.make());
    const keeper = Effect.runSync(
      Scope.provide(scope)(
        scopedKeeperAt({
          computer: 'c1',
          folder: ['x'],
          directory: async () => at.folder,
          writer: () => at.writer,
          host: () => null,
          fetch: async () =>
            new Response(
              new ReadableStream<Uint8Array>({
                start: (control) => {
                  control.enqueue(new Uint8Array(PIECE).fill(7));
                  go = () => {
                    control.enqueue(new Uint8Array(PIECE).fill(7));
                    control.close();
                  };
                },
              }),
            ),
        }),
      ),
    );
    await Effect.runPromise(
      keeper.keep({ key: 'talk', title: 'Talk', path: 'videos/talk.mp4' }),
    );
    while (at.files.get('talk.mp4')?.byteLength !== PIECE)
      await new Promise((done) => setTimeout(done, 1));
    await Effect.runPromise(Scope.close(scope, Exit.void));
    go();
    await new Promise((done) => setTimeout(done, 20));
    expect(at.files.get('talk.mp4')?.byteLength).toBe(PIECE);
    expect(at.files.has('talk.json')).toBe(false);
    expect(at.files.has('talk.keeping.json')).toBe(true);
  });

  it('keeps once when asked twice at the same time, and fails a keep asked after its account closed', async () => {
    const at = disk();
    let fetched = 0;
    const scope = Effect.runSync(Scope.make());
    const keeper = Effect.runSync(
      Scope.provide(scope)(
        scopedKeeperAt({
          computer: 'c1',
          folder: ['x'],
          directory: async () => at.folder,
          writer: () => at.writer,
          host: () => null,
          fetch: async () => {
            fetched += 1;
            return new Response(bytes(10));
          },
        }),
      ),
    );
    const file = { key: 'talk', title: 'Talk', path: 'videos/talk.mp4' };
    await Effect.runPromise(
      Effect.all([keeper.keep(file), keeper.keep(file)], {
        concurrency: 'unbounded',
      }),
    );
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    expect(fetched).toBeLessThanOrEqual(2);
    expect(at.files.get('talk.mp4')).toEqual(bytes(10));
    await Effect.runPromise(Scope.close(scope, Exit.void));
    const failed = await Effect.runPromise(Effect.flip(keeper.keep(file)));
    expect(failed._tag).toBe('KeepFailed');
  });

  it('fails a keep its Copy never takes up, instead of waiting for ever', async () => {
    const at = disk();
    let stuck = false;
    const keeper = keeperAt({
      computer: 'c1',
      folder: ['x'],
      directory: async () =>
        stuck ? new Promise<never>(() => undefined) : at.folder,
      writer: () => at.writer,
      host: () => null,
      fetch: async () => new Response(bytes(10)),
    });
    const file = { key: 'talk', title: 'Talk', path: 'videos/talk.mp4' };
    await Effect.runPromise(keeper.keep(file));
    expect(await lastOf(keeper, 'talk')).toMatchObject({ _tag: 'Kept' });
    stuck = true;
    Effect.runFork(keeper.drop('talk'));
    const failed = await Effect.runPromise(
      Effect.gen(function* () {
        const asked = yield* Effect.forkChild(Effect.flip(keeper.keep(file)));
        yield* Effect.yieldNow;
        yield* TestClock.adjust('30 seconds');
        return yield* Fiber.join(asked);
      }).pipe(Effect.provide(TestClock.layer())),
    );
    expect(failed.why).toBe('This device took too long to start keeping it');
  });

  it('in the apps, fails the move when the phone stops saying how its download goes', async () => {
    const at = disk();
    const { layer } = fakeHost({
      framed: true,
      offers: { feel: false, notify: false, download: true, links: false },
      onDownload: () => Effect.void,
    });
    const service = Effect.runSync(
      Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
    );
    const phoneDisk = diskAt(
      {
        computer: 'c1',
        folder: ['x'],
        directory: async () => at.folder,
        writer: () => at.writer,
        host: () => service,
        fetch: async () => Response.json({ url: 'https://x/t', until: 1 }),
      },
      { phoneQuiet: '20 millis' },
    );
    const failed = await Effect.runPromise(
      Effect.flip(
        phoneDisk.transfer(
          {
            key: 'talk',
            title: 'Talk',
            path: 'videos/talk.mp4',
            file: 'talk.mp4',
          },
          () => Effect.void,
        ),
      ),
    );
    expect(failed.why).toBe('The phone stopped saying how the download goes');
  });
});
