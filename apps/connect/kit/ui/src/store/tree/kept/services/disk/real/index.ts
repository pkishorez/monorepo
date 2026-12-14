import { holdLock } from '@kestack/opfs-files';
import { type Duration, Effect, Option, Stream } from 'effect';
import {
  FILE_PIECE_MAX,
  FileNotFound,
  type FilePart,
  HostRefused,
  type PhoneDownload,
} from '@kestack/connect-host-contract';
import type { HostService } from '../../../../../../services/host/contract/index.js';
import {
  fileOf,
  KEEPING,
  type KeepingRecord,
  PIECE,
  readKeeping,
  readKept,
  RECORD,
  resumeAt,
  stemOf,
  writtenKeeping,
  writtenKept,
  KeepFailed,
  type Place,
  type Writer,
} from '../../../shared/index.js';
import type { DiskService, Found, Landed, Left } from '../contract/index.js';

const whyOf = (cause: unknown) =>
  cause !== null &&
  typeof cause === 'object' &&
  'why' in cause &&
  typeof cause.why === 'string'
    ? cause.why
    : cause instanceof Error
      ? cause.message
      : String(cause);

const textIn = (folder: FileSystemDirectoryHandle, name: string) =>
  folder
    .getFileHandle(name)
    .then((handle) => handle.getFile())
    .then((file) => file.text())
    .catch(() => null);

const fileIn = (folder: FileSystemDirectoryHandle, name: string) =>
  folder
    .getFileHandle(name)
    .then((handle) => handle.getFile())
    .catch(() => null);

const removed = (folder: FileSystemDirectoryHandle, name: string) =>
  folder.removeEntry(name).catch(() => undefined);

const namesIn = async (folder: FileSystemDirectoryHandle) => {
  const names: Array<string> = [];
  for await (const name of (
    folder as unknown as { keys: () => AsyncIterable<string> }
  ).keys())
    names.push(name);
  return names;
};

const encoded = (text: string) => new TextEncoder().encode(text);

const MOVING = 'connect-plugin/moving';

class Gone extends Error {}

const progressOf = (done: number, total: number | null) =>
  total === null || total <= 0 ? null : Math.min(1, done / total);

type Progressed = (progress: number | null) => void;

interface Opened {
  readonly folder: FileSystemDirectoryHandle;
  readonly writer: Writer;
}

const PHONE_QUIET_AT_MOST: Duration.Input = '5 minutes';

const samePhoneDownload = (one: PhoneDownload, other: PhoneDownload) =>
  one.state === other.state &&
  one.received === other.received &&
  one.total === other.total &&
  one.error === other.error;

export const diskAt = (
  place: Place,
  {
    phoneQuiet = PHONE_QUIET_AT_MOST,
  }: { readonly phoneQuiet?: Duration.Input } = {},
): DiskService => {
  const downloadIdOf = (key: string) => `${place.computer}/${stemOf(key)}`;
  const holding = <A>(key: string, run: () => Promise<A>) =>
    holdLock(
      `${['connect-plugin', ...place.folder].join('/')}/${stemOf(key)}`,
      run,
    );
  const keptIn = async (folder: FileSystemDirectoryHandle, key: string) => {
    const record = readKept(
      (await textIn(folder, `${stemOf(key)}${RECORD}`)) ?? '',
    );
    if (record === null || record.key !== key) return null;
    const data = await fileIn(folder, record.file);
    return data !== null && data.size === record.size ? { record, data } : null;
  };
  const keepingIn = async (folder: FileSystemDirectoryHandle, key: string) =>
    readKeeping((await textIn(folder, `${stemOf(key)}${KEEPING}`)) ?? '');
  const opened = async (): Promise<Opened> => {
    const folder = await place.directory();
    const writer = place.writer();
    if (folder === null || writer === null)
      throw new Error('This browser can’t keep files');
    return { folder, writer };
  };
  const phone = async () => {
    const host = place.host;
    return (await Effect.runPromise(host.offers)).download ? host : null;
  };

  const writeKeeping = (writer: Writer, record: KeepingRecord) =>
    writer.replace(
      place.folder,
      `${stemOf(record.key)}${KEEPING}`,
      encoded(writtenKeeping(record)),
    );

  const finish = async (
    { folder, writer }: Opened,
    record: KeepingRecord,
    size: number,
  ): Promise<Found> => {
    await writer.replace(
      place.folder,
      `${stemOf(record.key)}${RECORD}`,
      encoded(
        writtenKept({
          key: record.key,
          title: record.title,
          size,
          file: record.file,
        }),
      ),
    );
    await removed(folder, `${stemOf(record.key)}${KEEPING}`);
    return { key: record.key, title: record.title, size };
  };

  const readRange = async (
    record: KeepingRecord,
    offset: number,
    signal: AbortSignal,
    take: (bytes: Uint8Array) => Promise<void>,
  ) => {
    let size: number | null = null;
    let read = 0;
    await Effect.runPromise(
      place.host
        .readFile({
          computer: place.computer,
          path: record.path,
          range: { offset, length: FILE_PIECE_MAX },
        })
        .pipe(
          Stream.runForEach((part: FilePart) =>
            part._tag === 'Head'
              ? Effect.sync(() => void (size = part.size))
              : Effect.promise(async () => {
                  read += part.bytes.byteLength;
                  await take(part.bytes);
                }),
          ),
        ),
      { signal },
    ).catch((cause: unknown) => {
      if (signal.aborted) throw cause;
      const why = whyOf(cause);
      throw cause instanceof FileNotFound
        ? new Gone(`The Computer has no ${record.path} any more`)
        : new Error(why);
    });
    return { size, read };
  };

  const overHost = async (
    at: Opened,
    record: KeepingRecord,
    signal: AbortSignal,
    progressed: Progressed,
  ) => {
    const { writer } = at;
    let offset = await writer.size(place.folder, record.file);
    let whole: number | null = null;
    if (offset === 0) {
      await writer.replace(place.folder, record.file, new Uint8Array(0));
      await writeKeeping(writer, record);
    }
    let piece = new Uint8Array(PIECE);
    let filled = 0;
    const flush = async () => {
      if (filled === 0) return;
      signal.throwIfAborted();
      const bytes = piece.subarray(0, filled).slice();
      await writer.write(place.folder, record.file, offset, bytes);
      offset += filled;
      filled = 0;
      piece = new Uint8Array(PIECE);
      signal.throwIfAborted();
      progressed(progressOf(offset, whole));
    };
    const take = async (value: Uint8Array) => {
      let from = 0;
      while (from < value.byteLength) {
        const size = Math.min(PIECE - filled, value.byteLength - from);
        piece.set(value.subarray(from, from + size), filled);
        filled += size;
        from += size;
        if (filled === PIECE) await flush();
      }
    };
    while (whole === null || offset < whole) {
      const { size, read } = await readRange(record, offset, signal, take);
      whole = size ?? whole;
      await flush();
      if (read < FILE_PIECE_MAX) break;
    }
    if (whole !== null && offset !== whole)
      throw new Error('The file came short, so it was not kept');
    signal.throwIfAborted();
    return finish(at, record, offset);
  };

  const moveFromPhone = async (
    at: Opened,
    host: HostService,
    record: KeepingRecord,
    download: PhoneDownload,
    signal: AbortSignal,
    progressed: Progressed,
  ) => {
    const { writer } = at;
    const id = downloadIdOf(record.key);
    let offset = resumeAt(await writer.size(place.folder, record.file));
    while (true) {
      const piece = await Effect.runPromise(
        host.readDownload({ id, offset, length: PIECE }),
        { signal },
      ).catch((cause) => {
        if (signal.aborted) throw cause;
        throw new Error(
          cause instanceof HostRefused
            ? cause.why
            : 'The phone did not hand over the file',
        );
      });
      signal.throwIfAborted();
      const length = piece.bytes.byteLength;
      if (length > 0) {
        await writer.write(place.folder, record.file, offset, piece.bytes);
        offset += length;
        progressed(progressOf(offset, download.total));
      }
      if (piece.eof || length === 0) break;
    }
    signal.throwIfAborted();
    if (download.total !== null && offset !== download.total) {
      await writer.replace(place.folder, record.file, new Uint8Array(0));
      throw new Error('The file came short, so it was not kept');
    }
    const found = await finish(at, record, offset);
    await Effect.runPromise(host.removeDownload(id));
    return found;
  };

  const askLink = (path: string) =>
    Effect.runPromise(
      place.host.fileLink({ computer: place.computer, path }),
    ).then(
      (given) => given.url,
      (cause: unknown) => {
        const why = `Connect would not link this file: ${whyOf(cause)}`;
        throw cause instanceof FileNotFound ? new Gone(why) : new Error(why);
      },
    );

  const downloadsOf = async (host: HostService) =>
    Option.getOrElse(
      await Effect.runPromise(Stream.runHead(host.downloads)),
      () => [] as ReadonlyArray<PhoneDownload>,
    );

  const held = (
    { key }: KeepingRecord,
    signal: AbortSignal,
    run: (at: Opened, record: KeepingRecord) => Promise<Found>,
  ) =>
    holding(key, async (): Promise<Landed> => {
      signal.throwIfAborted();
      const at = await opened();
      const now = await keepingIn(at.folder, key);
      if (now !== null) return run(at, now);
      const kept = await keptIn(at.folder, key);
      return kept === null
        ? null
        : { key, title: kept.record.title, size: kept.record.size };
    });

  const overPhone = async (
    host: HostService,
    record: KeepingRecord,
    signal: AbortSignal,
    progressed: Progressed,
  ) => {
    const id = downloadIdOf(record.key);
    const listed = await downloadsOf(host);
    let download = listed.find((each) => each.id === id) ?? null;
    if (download?.state === 'failed' || download?.state === 'cancelled') {
      await Effect.runPromise(host.removeDownload(id));
      download = null;
    }
    if (download === null) {
      const url = await askLink(record.path);
      await Effect.runPromise(host.download({ id, url, title: record.title }), {
        signal,
      }).catch((cause) => {
        if (signal.aborted) throw cause;
        throw new Error(
          cause instanceof HostRefused ? cause.why : 'The phone did not answer',
        );
      });
    }
    const settled = await Effect.runPromise(
      host.downloads.pipe(
        Stream.flatMap((list) => {
          const found = list.find((each) => each.id === id);
          return found === undefined ? Stream.empty : Stream.make(found);
        }),
        Stream.changesWith(samePhoneDownload),
        Stream.timeoutOrElse({
          duration: phoneQuiet,
          orElse: () =>
            Stream.fail(
              new Error('The phone stopped saying how the download goes'),
            ),
        }),
        Stream.tap((now) =>
          Effect.sync(() => progressed(progressOf(now.received, now.total))),
        ),
        Stream.filter(
          (now) =>
            now.state === 'done' ||
            now.state === 'failed' ||
            now.state === 'cancelled',
        ),
        Stream.runHead,
      ),
      { signal },
    );
    if (Option.isNone(settled)) throw new Error('The download stopped');
    if (settled.value.state !== 'done')
      throw new Error(settled.value.error ?? 'The download stopped');
    const whole = settled.value;
    return holdLock(MOVING, () =>
      held(record, signal, (at, now) =>
        moveFromPhone(at, host, now, whole, signal, progressed),
      ),
    );
  };

  const readyOnPhone = async (key: string) => {
    const host = await phone();
    if (host === null) return false;
    const id = downloadIdOf(key);
    const found = (await downloadsOf(host)).find((each) => each.id === id);
    return (
      found !== undefined &&
      (found.state === 'done' || found.state === 'running')
    );
  };

  const cleared = async (key: string) => {
    await holding(key, async () => {
      const folder = await place.directory();
      if (folder === null) return;
      const stem = stemOf(key);
      const record = readKept((await textIn(folder, `${stem}${RECORD}`)) ?? '');
      const keeping = await keepingIn(folder, key);
      await removed(folder, `${stem}${RECORD}`);
      await removed(folder, `${stem}${KEEPING}`);
      for (const file of new Set([record?.file, keeping?.file]))
        if (file !== undefined) await removed(folder, file);
    });
    const host = await phone();
    if (host !== null)
      await Effect.runPromise(host.removeDownload(downloadIdOf(key)));
  };

  const scanned = async () => {
    const folder = await place.directory();
    if (folder === null) return { found: [], left: [] };
    const names = await namesIn(folder).catch(() => []);
    const found: Array<Found> = [];
    const left: Array<Left> = [];
    for (const name of names.filter(
      (each) => each.endsWith(RECORD) && !each.endsWith(KEEPING),
    )) {
      const record = readKept((await textIn(folder, name)) ?? '');
      const kept = record === null ? null : await keptIn(folder, record.key);
      if (kept === null || found.some((each) => each.key === kept.record.key))
        continue;
      const { key, title, size } = kept.record;
      found.push({ key, title, size });
    }
    for (const name of names.filter((each) => each.endsWith(KEEPING))) {
      const record = readKeeping((await textIn(folder, name)) ?? '');
      if (
        record === null ||
        found.some((each) => each.key === record.key) ||
        left.some((each) => each.record.key === record.key)
      )
        await removed(folder, name);
      else left.push({ record, ready: await readyOnPhone(record.key) });
    }
    return { found, left };
  };

  const swept = async () => {
    const host = await phone();
    const folder = await place.directory();
    if (host === null || folder === null) return;
    const going = new Set(
      (await namesIn(folder).catch(() => []))
        .filter((name) => name.endsWith(KEEPING))
        .map((name) => name.slice(0, -KEEPING.length)),
    );
    const own = `${place.computer}/`;
    for (const { id } of await downloadsOf(host))
      if (id.startsWith(own) && !going.has(id.slice(own.length)))
        await Effect.runPromise(host.removeDownload(id));
  };

  const failed = (cause: unknown) => new KeepFailed({ why: whyOf(cause) });

  return {
    reachable: place.reachable ?? Stream.make(true),
    scan: Effect.promise(scanned),
    sweep: Effect.promise(swept).pipe(Effect.catchCause(() => Effect.void)),
    prepare: ({ key, title, path }) =>
      Effect.tryPromise({
        try: async () => {
          const { folder, writer } = await opened();
          const existing = await keepingIn(folder, key);
          if (existing !== null && existing.path === path) {
            const resumed: KeepingRecord = { ...existing, title };
            await writeKeeping(writer, resumed);
            return resumed;
          }
          await cleared(key);
          const record: KeepingRecord = {
            key,
            title,
            path,
            file: fileOf(key, path),
          };
          await writeKeeping(writer, record);
          return record;
        },
        catch: failed,
      }),
    transfer: (record, progressed) =>
      Effect.tryPromise({
        try: async (signal) => {
          const told: Progressed = (progress) => {
            if (!signal.aborted) Effect.runFork(progressed(progress));
          };
          try {
            const host = await phone();
            return host !== null
              ? await overPhone(host, record, signal, told)
              : await held(record, signal, (at, now) =>
                  overHost(at, now, signal, told),
                );
          } catch (cause) {
            if (cause instanceof Gone && !signal.aborted)
              await cleared(record.key).catch(() => undefined);
            throw cause;
          }
        },
        catch: failed,
      }),
    clear: (key) => Effect.promise(() => cleared(key).catch(() => undefined)),
    get: (key) =>
      Effect.tryPromise({
        try: async () => {
          const folder = await place.directory();
          const kept = folder === null ? null : await keptIn(folder, key);
          if (kept === null) throw new Error('This file is not kept here');
          return kept.data;
        },
        catch: failed,
      }),
    link: (path) =>
      Effect.tryPromise({ try: () => askLink(path), catch: failed }),
  };
};
