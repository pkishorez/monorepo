import { Data, Effect, Schema, Stream, SubscriptionRef } from 'effect';
import {
  LINK_PATH,
  LinkGiven,
  PHONE_READ_WAIT,
  type PhoneAnswer,
  type PhoneAsk,
  type PhoneDownload,
  type PhoneNews,
  type PhoneOffers,
} from '@kestack/connect-protocol/forward';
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
}

export interface Line {
  readonly ask: (
    ask: PhoneAsk,
    options?: { readonly wait?: number },
  ) => Promise<PhoneAnswer | null>;
  readonly offers: () => Promise<PhoneOffers>;
  readonly hear: (listener: (news: PhoneNews) => void) => () => void;
}

export interface Place {
  readonly computer: string;
  readonly folder: ReadonlyArray<string>;
  readonly directory: () => Promise<FileSystemDirectoryHandle | null>;
  readonly writer: () => Writer | null;
  readonly line: () => Line | null;
  readonly fetch: typeof globalThis.fetch;
}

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

const locked = <A>(run: () => Promise<A>): Promise<A> => {
  const locks = (
    globalThis.navigator as
      | {
          readonly locks?: {
            request: (name: string, run: () => Promise<A>) => Promise<A>;
          };
        }
      | undefined
  )?.locks;
  return locks === undefined
    ? run()
    : locks.request('connect-plugin/moving', run);
};

const progressOf = (done: number, total: number | null) =>
  total === null || total <= 0 ? null : Math.min(1, done / total);

export const keeperAt = (place: Place): Keeper => {
  const files = new Map<string, KeptFile>();
  const list = Effect.runSync(
    SubscriptionRef.make<ReadonlyArray<KeptFile>>([]),
  );
  const running = new Map<string, AbortController>();
  const downloadIdOf = (key: string) => `${place.computer}/${stemOf(key)}`;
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

  const overWeb = async (record: KeepingRecord, signal: AbortSignal) => {
    const { folder, writer } = await folderOrFail();
    const written = await writer.size(place.folder, record.file);
    const response = await place.fetch(
      `/c/${encodeURIComponent(place.computer)}/files/${record.path}`,
      {
        credentials: 'include',
        signal,
        headers: written > 0 ? { range: `bytes=${written}-` } : {},
      },
    );
    if (!response.ok || response.body === null)
      throw new Error(
        `The Computer answered ${response.status}, so nothing was kept`,
      );
    let at = response.status === 206 ? written : 0;
    const whole = totalOf(response.headers, response.status);
    if (at === 0 && written > 0)
      await writer.replace(place.folder, record.file, new Uint8Array(0));
    const reader = response.body.getReader();
    let piece = new Uint8Array(PIECE);
    let filled = 0;
    const flush = async () => {
      if (filled === 0) return;
      const bytes = piece.subarray(0, filled).slice();
      await writer.write(place.folder, record.file, at, bytes);
      at += filled;
      filled = 0;
      piece = new Uint8Array(PIECE);
      shown({
        _tag: 'Keeping',
        key: record.key,
        title: record.title,
        progress: progressOf(at, whole),
      });
    };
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
    if (whole !== null && at !== whole)
      throw new Error('The file came short, so it was not kept');
    await finish(folder, writer, record, at);
  };

  const moveFromPhone = (
    line: Line,
    record: KeepingRecord,
    download: PhoneDownload,
  ) =>
    locked(async () => {
      const { folder, writer } = await folderOrFail();
      const id = downloadIdOf(record.key);
      let at = resumeAt(await writer.size(place.folder, record.file));
      while (true) {
        const answer = await line.ask(
          { _tag: 'Read', id, offset: at, length: PIECE },
          { wait: PHONE_READ_WAIT },
        );
        if (answer?._tag !== 'Piece')
          throw new Error(
            answer?._tag === 'Refused'
              ? answer.why
              : 'The phone did not hand over the file',
          );
        if (answer.bytes.byteLength > 0) {
          await writer.write(place.folder, record.file, at, answer.bytes);
          at += answer.bytes.byteLength;
          shown({
            _tag: 'Keeping',
            key: record.key,
            title: record.title,
            progress: progressOf(at, download.total),
          });
        }
        if (answer.eof || answer.bytes.byteLength === 0) break;
      }
      if (download.total !== null && at !== download.total) {
        await writer.replace(place.folder, record.file, new Uint8Array(0));
        throw new Error('The file came short, so it was not kept');
      }
      await finish(folder, writer, record, at);
      await line.ask({ _tag: 'Remove', id });
    });

  const askLink = async (path: string) => {
    const response = await place.fetch(LINK_PATH, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ computer: place.computer, path }),
    });
    if (!response.ok)
      throw new Error(`Connect would not link this file (${response.status})`);
    return Schema.decodeUnknownSync(LinkGiven)(await response.json()).url;
  };

  const downloadsOf = async (line: Line) => {
    const answer = await line.ask({ _tag: 'Downloads' });
    return answer?._tag === 'Downloads' ? answer.downloads : null;
  };

  const overPhone = async (
    line: Line,
    record: KeepingRecord,
    signal: AbortSignal,
  ) => {
    const id = downloadIdOf(record.key);
    const listed = await downloadsOf(line);
    let download = listed?.find((each) => each.id === id) ?? null;
    if (download === null || download.state === 'cancelled') {
      const url = await askLink(record.path);
      const started = await line.ask({
        _tag: 'Download',
        id,
        url,
        title: record.title,
      });
      if (started?._tag !== 'Done')
        throw new Error(
          started?._tag === 'Refused'
            ? started.why
            : 'The phone did not answer',
        );
    }
    download = await new Promise<PhoneDownload>((done, failed) => {
      const settled = (now: PhoneDownload) => {
        if (now.id !== id) return false;
        shown({
          _tag: 'Keeping',
          key: record.key,
          title: record.title,
          progress: progressOf(now.received, now.total),
        });
        if (now.state === 'done') {
          stop();
          done(now);
          return true;
        }
        if (now.state === 'failed' || now.state === 'cancelled') {
          stop();
          failed(new Error(now.error ?? 'The download stopped'));
          return true;
        }
        return false;
      };
      const stop = line.hear((news) => {
        if (news._tag === 'DownloadChanged') settled(news.download);
      });
      signal.addEventListener('abort', () => {
        stop();
        failed(new Error('Stopped'));
      });
      void downloadsOf(line).then((now) =>
        now?.forEach((each) => settled(each)),
      );
    });
    if (signal.aborted) return;
    await moveFromPhone(line, record, download);
  };

  const run = (record: KeepingRecord) => {
    running.get(record.key)?.abort();
    const control = new AbortController();
    running.set(record.key, control);
    shown({
      _tag: 'Keeping',
      key: record.key,
      title: record.title,
      progress: null,
    });
    const line = place.line();
    void (async () => {
      const offers = line === null ? null : await line.offers();
      if (line !== null && offers?.download === true)
        await overPhone(line, record, control.signal);
      else await overWeb(record, control.signal);
    })()
      .catch((cause) => {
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

  const scanned = Effect.runSync(
    Effect.cached(
      Effect.promise(async () => {
        const folder = await place.directory();
        if (folder === null) return;
        const names = await namesIn(folder).catch(() => []);
        for (const name of names) {
          if (name.endsWith(KEEPING)) {
            const record = readKeeping((await textIn(folder, name)) ?? '');
            if (record !== null && !files.has(record.key)) run(record);
          } else if (name.endsWith(RECORD)) {
            const record = readKept((await textIn(folder, name)) ?? '');
            if (record === null || files.has(record.key)) continue;
            const data = await fileIn(folder, record.file);
            if (data !== null && data.size === record.size)
              shown({
                _tag: 'Kept',
                key: record.key,
                title: record.title,
                size: record.size,
              });
          }
        }
      }),
    ),
  );

  const dropFiles = async (key: string) => {
    running.get(key)?.abort();
    running.delete(key);
    const folder = await place.directory();
    if (folder !== null) {
      const stem = stemOf(key);
      const record = readKept((await textIn(folder, `${stem}${RECORD}`)) ?? '');
      const keeping = readKeeping(
        (await textIn(folder, `${stem}${KEEPING}`)) ?? '',
      );
      await removed(folder, `${stem}${RECORD}`);
      await removed(folder, `${stem}${KEEPING}`);
      for (const file of new Set([record?.file, keeping?.file]))
        if (file !== undefined) await removed(folder, file);
    }
    const line = place.line();
    if (line !== null && (await line.offers()).download)
      await line.ask({ _tag: 'Remove', id: downloadIdOf(key) });
    hidden(key);
  };

  return {
    keep: ({ key, title, path }) =>
      Effect.andThen(
        scanned,
        Effect.tryPromise({
          try: async () => {
            const { writer } = await folderOrFail();
            await dropFiles(key);
            const record: KeepingRecord = {
              key,
              title,
              path,
              file: fileOf(key, path),
            };
            await writer.replace(
              place.folder,
              `${stemOf(key)}${KEEPING}`,
              encoded(writtenKeeping(record)),
            );
            run(record);
          },
          catch: (cause) => new KeepFailed({ why: whyOf(cause) }),
        }),
      ),
    kept: Stream.unwrap(Effect.as(scanned, SubscriptionRef.changes(list))),
    get: (key) =>
      Effect.andThen(
        scanned,
        Effect.tryPromise({
          try: async () => {
            const folder = await place.directory();
            const record =
              folder === null
                ? null
                : readKept(
                    (await textIn(folder, `${stemOf(key)}${RECORD}`)) ?? '',
                  );
            const data =
              folder === null || record === null
                ? null
                : await fileIn(folder, record.file);
            if (data === null || data.size !== record?.size)
              throw new Error('This file is not kept here');
            return data;
          },
          catch: (cause) => new KeepFailed({ why: whyOf(cause) }),
        }),
      ),
    drop: (key) => Effect.promise(() => dropFiles(key).catch(() => undefined)),
  };
};
