import { holdLock } from '@kestack/opfs-files';
import { Data, Effect, Option, Schema, Stream, SubscriptionRef } from 'effect';
import {
  encodedPath,
  LINK_PATH,
  LinkGiven,
} from '@kestack/connect-protocol/forward';
import {
  HostRefused,
  type PhoneDownload,
} from '@kestack/connect-protocol/frame';
import type { HostService } from '../../../services/host/contract/index.js';
import type { DoorFetch } from '../../../services/host/contract/index.js';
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
  totalOf,
  versionOf,
  writtenKeeping,
  writtenKept,
} from './records.js';
import type { Writer } from './writer.js';

export const KeptFile = Schema.Union([
  Schema.TaggedStruct('Keeping', {
    key: Schema.String,
    title: Schema.String,
    progress: Schema.NullOr(Schema.Finite),
  }),
  Schema.TaggedStruct('Kept', {
    key: Schema.String,
    title: Schema.String,
    size: Schema.Finite,
  }),
  Schema.TaggedStruct('Failed', {
    key: Schema.String,
    title: Schema.String,
    why: Schema.String,
  }),
]);
export type KeptFile = typeof KeptFile.Type;

export class KeepFailed extends Data.TaggedError('KeepFailed')<{
  readonly why: string;
}> {}

export interface ToKeep {
  readonly key: string;
  readonly title: string;
  readonly path: string;
}

export interface Keeper {
  readonly keep: (file: ToKeep) => Effect.Effect<void, KeepFailed>;
  readonly kept: Stream.Stream<ReadonlyArray<KeptFile>>;
  readonly get: (key: string) => Effect.Effect<File, KeepFailed>;
  readonly drop: (key: string) => Effect.Effect<void>;
  readonly link: (path: string) => Effect.Effect<string, KeepFailed>;
}

export interface Place {
  readonly computer: string;
  readonly folder: ReadonlyArray<string>;
  readonly directory: () => Promise<FileSystemDirectoryHandle | null>;
  readonly writer: () => Writer | null;
  readonly host: () => HostService | null;
  readonly fetch: DoorFetch;
  readonly onLocalPage?: boolean | undefined;
  readonly reachable?: Stream.Stream<boolean> | undefined;
}

export const filesUrl = (computer: string, path: string) =>
  `/c/${encodeURIComponent(computer)}/files/${encodedPath(path)}`;

const whyOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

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

const locked = holdLock;

const MOVING = 'connect-plugin/moving';

class Gone extends Error {}

const progressOf = (done: number, total: number | null) =>
  total === null || total <= 0 ? null : Math.min(1, done / total);

export const keeperAt = (place: Place): Keeper => {
  const files = new Map<string, KeptFile>();
  const list = Effect.runSync(
    SubscriptionRef.make<ReadonlyArray<KeptFile>>([]),
  );
  const running = new Map<string, AbortController>();
  const waiting = new Map<string, KeepingRecord>();
  let online = place.reachable === undefined;
  const downloadIdOf = (key: string) => `${place.computer}/${stemOf(key)}`;
  const holding = <A>(key: string, run: () => Promise<A>) =>
    locked(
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
  const shown = (file: KeptFile) => {
    files.set(file.key, file);
    Effect.runSync(SubscriptionRef.set(list, [...files.values()]));
  };
  const hidden = (key: string) => {
    files.delete(key);
    Effect.runSync(SubscriptionRef.set(list, [...files.values()]));
  };
  const folderOrFail = async () => {
    const folder = await place.directory();
    const writer = place.writer();
    if (folder === null || writer === null)
      throw new Error('This browser can’t keep files');
    return { folder, writer };
  };

  const writeKeeping = (writer: Writer, record: KeepingRecord) =>
    writer.replace(
      place.folder,
      `${stemOf(record.key)}${KEEPING}`,
      encoded(writtenKeeping(record)),
    );

  const progressed = (
    record: KeepingRecord,
    signal: AbortSignal,
    progress: number | null,
  ) => {
    if (!signal.aborted)
      shown({
        _tag: 'Keeping',
        key: record.key,
        title: record.title,
        progress,
      });
  };

  const finish = async (
    folder: FileSystemDirectoryHandle,
    writer: Writer,
    record: KeepingRecord,
    size: number,
  ) => {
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
    shown({ _tag: 'Kept', key: record.key, title: record.title, size });
  };

  const overWeb = async (
    { folder, writer }: Awaited<ReturnType<typeof folderOrFail>>,
    record: KeepingRecord,
    signal: AbortSignal,
  ) => {
    const written =
      record.version === undefined
        ? 0
        : await writer.size(place.folder, record.file);
    const response = await place.fetch(filesUrl(place.computer, record.path), {
      credentials: 'include',
      signal,
      headers:
        written > 0 && record.version !== undefined
          ? { range: `bytes=${written}-`, 'if-range': record.version }
          : {},
    });
    if (response.status === 416 && totalOf(response.headers, 416) === written)
      return finish(folder, writer, record, written);
    if (!response.ok || response.body === null) {
      const why = `The Computer answered ${response.status}, so nothing was kept`;
      throw response.status === 404 || response.status === 410
        ? new Gone(why)
        : new Error(why);
    }
    let at = response.status === 206 ? written : 0;
    const whole = totalOf(response.headers, response.status);
    if (at === 0) {
      await writer.replace(place.folder, record.file, new Uint8Array(0));
      await writeKeeping(writer, {
        ...record,
        version: versionOf(response.headers),
      });
    }
    const reader = response.body.getReader();
    let piece = new Uint8Array(PIECE);
    let filled = 0;
    const flush = async () => {
      if (filled === 0) return;
      signal.throwIfAborted();
      const bytes = piece.subarray(0, filled).slice();
      await writer.write(place.folder, record.file, at, bytes);
      at += filled;
      filled = 0;
      piece = new Uint8Array(PIECE);
      progressed(record, signal, progressOf(at, whole));
    };
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        let from = 0;
        while (from < value.byteLength) {
          const take = Math.min(PIECE - filled, value.byteLength - from);
          piece.set(value.subarray(from, from + take), filled);
          filled += take;
          from += take;
          if (filled === PIECE) await flush();
        }
      }
      await flush();
    } catch (cause) {
      void reader.cancel().catch(() => undefined);
      throw cause;
    }
    if (whole !== null && at !== whole)
      throw new Error('The file came short, so it was not kept');
    signal.throwIfAborted();
    await finish(folder, writer, record, at);
  };

  const moveFromPhone = async (
    { folder, writer }: Awaited<ReturnType<typeof folderOrFail>>,
    host: HostService,
    record: KeepingRecord,
    download: PhoneDownload,
    signal: AbortSignal,
  ) => {
    const id = downloadIdOf(record.key);
    let at = resumeAt(await writer.size(place.folder, record.file));
    while (true) {
      const piece = await Effect.runPromise(
        host.readDownload({ id, offset: at, length: PIECE }),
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
        await writer.write(place.folder, record.file, at, piece.bytes);
        at += length;
        progressed(record, signal, progressOf(at, download.total));
      }
      if (piece.eof || length === 0) break;
    }
    signal.throwIfAborted();
    if (download.total !== null && at !== download.total) {
      await writer.replace(place.folder, record.file, new Uint8Array(0));
      throw new Error('The file came short, so it was not kept');
    }
    await finish(folder, writer, record, at);
    await Effect.runPromise(host.removeDownload(id));
  };

  const askLink = async (path: string) => {
    const response = await place.fetch(LINK_PATH, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ computer: place.computer, path }),
    });
    if (!response.ok) {
      const why = `Connect would not link this file (${response.status})`;
      throw response.status === 404 ? new Gone(why) : new Error(why);
    }
    return Schema.decodeUnknownSync(LinkGiven)(await response.json()).url;
  };

  const downloadsOf = async (host: HostService) =>
    Option.getOrElse(
      await Effect.runPromise(Stream.runHead(host.downloads)),
      () => [] as ReadonlyArray<PhoneDownload>,
    );

  const overPhone = async (
    host: HostService,
    record: KeepingRecord,
    signal: AbortSignal,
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
        Stream.tap((now) =>
          Effect.sync(() =>
            progressed(record, signal, progressOf(now.received, now.total)),
          ),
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
    await locked(MOVING, () =>
      held(record, signal, (opened, now) =>
        moveFromPhone(opened, host, now, whole, signal),
      ),
    );
  };

  const held = (
    { key }: KeepingRecord,
    signal: AbortSignal,
    run: (
      opened: Awaited<ReturnType<typeof folderOrFail>>,
      record: KeepingRecord,
    ) => Promise<void>,
  ) =>
    holding(key, async () => {
      signal.throwIfAborted();
      const opened = await folderOrFail();
      const now = await keepingIn(opened.folder, key);
      if (now !== null) return run(opened, now);
      const kept = await keptIn(opened.folder, key);
      if (kept === null) hidden(key);
      else
        shown({
          _tag: 'Kept',
          key,
          title: kept.record.title,
          size: kept.record.size,
        });
    });

  const run = (record: KeepingRecord) => {
    running.get(record.key)?.abort(new Error('Stopped'));
    const control = new AbortController();
    running.set(record.key, control);
    shown({
      _tag: 'Keeping',
      key: record.key,
      title: record.title,
      progress: null,
    });
    const host = place.host();
    void (async () => {
      const offers =
        host === null ? null : await Effect.runPromise(host.offers);
      if (host !== null && offers?.download === true)
        await overPhone(host, record, control.signal);
      else
        await held(record, control.signal, (opened, now) =>
          overWeb(opened, now, control.signal),
        );
    })()
      .catch(async (cause) => {
        if (control.signal.aborted) return;
        if (cause instanceof Gone)
          await cleared(record.key).catch(() => undefined);
        if (!control.signal.aborted)
          shown({
            _tag: 'Failed',
            key: record.key,
            title: record.title,
            why: whyOf(cause),
          });
      })
      .finally(() => {
        if (running.get(record.key) === control) running.delete(record.key);
      });
  };

  const readyOnPhone = async (key: string) => {
    const host = place.host();
    if (host === null || !(await Effect.runPromise(host.offers)).download)
      return false;
    const id = downloadIdOf(key);
    const found = (await downloadsOf(host)).find((each) => each.id === id);
    return (
      found !== undefined &&
      (found.state === 'done' || found.state === 'running')
    );
  };

  const resumeOrWait = async (
    folder: FileSystemDirectoryHandle,
    record: KeepingRecord,
  ) => {
    if (online || (await readyOnPhone(record.key)) || online) {
      run(record);
      return;
    }
    if ((await keepingIn(folder, record.key)) === null) return;
    if (online) run(record);
    else waiting.set(record.key, record);
  };

  const watching = Effect.runSync(
    Effect.cached(
      place.reachable === undefined
        ? Effect.void
        : Effect.forkDetach(
            place.reachable
              .pipe(
                Stream.changes,
                Stream.runForEach((now) =>
                  Effect.sync(() => {
                    online = now;
                    if (!now) return;
                    const pending = [...waiting.values()];
                    waiting.clear();
                    for (const record of pending)
                      if (!running.has(record.key)) run(record);
                  }),
                ),
              )
              .pipe(Effect.catchCause(() => Effect.void)),
          ).pipe(Effect.asVoid),
    ),
  );

  const scanned = Effect.runSync(
    Effect.cached(
      Effect.andThen(
        watching,
        Effect.promise(async () => {
          const folder = await place.directory();
          if (folder === null) return;
          const names = await namesIn(folder).catch(() => []);
          const keeping = names.filter((name) => name.endsWith(KEEPING));
          const records = names.filter(
            (name) => name.endsWith(RECORD) && !name.endsWith(KEEPING),
          );
          for (const name of records) {
            const record = readKept((await textIn(folder, name)) ?? '');
            const kept =
              record === null ? null : await keptIn(folder, record.key);
            if (kept === null || files.has(kept.record.key)) continue;
            const { key, title, size } = kept.record;
            shown({ _tag: 'Kept', key, title, size });
          }
          for (const name of keeping) {
            const record = readKeeping((await textIn(folder, name)) ?? '');
            if (record === null || files.has(record.key))
              await removed(folder, name);
            else await resumeOrWait(folder, record);
          }
        }),
      ),
    ),
  );

  const swept = Effect.runSync(
    Effect.cached(
      Effect.andThen(
        scanned,
        Effect.promise(async () => {
          const host = place.host();
          const folder = await place.directory();
          if (host === null || folder === null) return;
          if (!(await Effect.runPromise(host.offers)).download) return;
          const going = new Set(
            (await namesIn(folder).catch(() => []))
              .filter((name) => name.endsWith(KEEPING))
              .map((name) => name.slice(0, -KEEPING.length)),
          );
          const own = `${place.computer}/`;
          for (const { id } of await downloadsOf(host))
            if (id.startsWith(own) && !going.has(id.slice(own.length)))
              await Effect.runPromise(host.removeDownload(id));
        }).pipe(Effect.catchCause(() => Effect.void)),
      ),
    ),
  );

  const tidied = Effect.tap(scanned, () => Effect.forkDetach(swept));

  const cleared = async (key: string) => {
    waiting.delete(key);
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
    const host = place.host();
    if (host !== null && (await Effect.runPromise(host.offers)).download)
      await Effect.runPromise(host.removeDownload(downloadIdOf(key)));
  };

  const dropFiles = async (key: string) => {
    waiting.delete(key);
    running.get(key)?.abort(new Error('Stopped'));
    running.delete(key);
    await cleared(key);
    hidden(key);
  };

  return {
    keep: ({ key, title, path }) =>
      Effect.andThen(
        swept,
        Effect.tryPromise({
          try: async () => {
            const { folder, writer } = await folderOrFail();
            const existing = await keepingIn(folder, key);
            if (existing !== null && existing.path === path) {
              const resumed: KeepingRecord = { ...existing, title };
              await writeKeeping(writer, resumed);
              waiting.delete(key);
              run(resumed);
              return;
            }
            await dropFiles(key);
            const record: KeepingRecord = {
              key,
              title,
              path,
              file: fileOf(key, path),
            };
            await writeKeeping(writer, record);
            waiting.delete(key);
            run(record);
          },
          catch: (cause) => new KeepFailed({ why: whyOf(cause) }),
        }),
      ),
    kept: Stream.unwrap(Effect.as(tidied, SubscriptionRef.changes(list))),
    get: (key) =>
      Effect.andThen(
        scanned,
        Effect.tryPromise({
          try: async () => {
            const folder = await place.directory();
            const kept = folder === null ? null : await keptIn(folder, key);
            if (kept === null) throw new Error('This file is not kept here');
            return kept.data;
          },
          catch: (cause) => new KeepFailed({ why: whyOf(cause) }),
        }),
      ),
    drop: (key) => Effect.promise(() => dropFiles(key).catch(() => undefined)),
    link: (path) =>
      place.onLocalPage === true
        ? Effect.tryPromise({
            try: () => askLink(path),
            catch: (cause) => new KeepFailed({ why: whyOf(cause) }),
          })
        : Effect.succeed(filesUrl(place.computer, path)),
  };
};
