import type { FileStore } from '@kestack/opfs-files';
import type { Kept } from './records.ts';

export type Ended =
  | { readonly _tag: 'Whole'; readonly size: number }
  | { readonly _tag: 'Stopped' }
  | { readonly _tag: 'Refused'; readonly why: string }
  | { readonly _tag: 'Cut'; readonly why: string };

type Noted = Partial<Pick<Kept, 'done' | 'total' | 'edition' | 'type'>>;

const WRITE_AT = 1024 * 1024;
const WRITE_EVERY = 250;

const wordsOf = (error: unknown) =>
  error instanceof Error && error.message !== ''
    ? error.message
    : String(error);

const joined = (parts: ReadonlyArray<Uint8Array>, size: number) => {
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.byteLength;
  }
  return whole;
};

const editionOf = ({ headers }: Response) =>
  headers.get('etag') ?? headers.get('last-modified');

const isAnotherFile = (kept: Kept, response: Response) => {
  const edition = editionOf(response);
  return kept.edition !== null && edition !== null && kept.edition !== edition;
};

const lengthOf = ({ headers }: Response) => {
  const length = Number(headers.get('content-length') ?? Number.NaN);
  return Number.isSafeInteger(length) && !headers.has('content-encoding')
    ? length
    : null;
};

export const transfer = async (
  kept: Kept,
  {
    files,
    name,
    get,
    signal,
    note,
  }: {
    readonly files: FileStore;
    readonly name: string;
    readonly get: typeof fetch;
    readonly signal: AbortSignal;
    readonly note: (noted: Noted) => void;
  },
): Promise<Ended> => {
  let at = await files.size(name);
  if (at > 0 && at === kept.total) return { _tag: 'Whole', size: at };

  let response: Response;
  try {
    response = await get(kept.url, {
      signal,
      cache: 'no-store',
      headers: at > 0 ? { Range: `bytes=${at}-` } : {},
    });
  } catch (error) {
    return signal.aborted
      ? { _tag: 'Stopped' }
      : { _tag: 'Cut', why: wordsOf(error) };
  }

  const cannotGoOn = at > 0 && response.status === 416;
  if ((!response.ok && !cannotGoOn) || response.body === null) {
    await response.body?.cancel();
    return { _tag: 'Refused', why: `HTTP ${response.status}` };
  }
  const continues = response.status === 206 && !isAnotherFile(kept, response);
  if (at > 0 && !continues) {
    await files.remove(name);
    note({ done: 0, total: null, edition: null });
    if (response.status !== 200) {
      await response.body.cancel();
      return { _tag: 'Cut', why: 'The file changed on the server.' };
    }
    at = 0;
  }

  const length = lengthOf(response);
  let total = length === null ? null : at + length;
  note({
    done: at,
    total,
    edition: editionOf(response),
    type: response.headers.get('content-type') ?? '',
  });

  const reader = response.body.getReader();
  let waiting: Array<Uint8Array> = [];
  let waitingSize = 0;
  let writtenAt = performance.now();

  const write = async () => {
    if (waitingSize === 0) return;
    const bytes = joined(waiting, waitingSize);
    const size = waitingSize;
    waiting = [];
    waitingSize = 0;
    await files.writeChunk(name, at, bytes);
    at += size;
    writtenAt = performance.now();
    if (total !== null && at > total) total = null;
    note({ done: at, total });
  };

  let cut: string | null = null;
  try {
    for (;;) {
      let read: ReadableStreamReadResult<Uint8Array>;
      try {
        read = await reader.read();
      } catch (error) {
        cut = wordsOf(error);
        break;
      }
      if (read.done) break;
      waiting.push(read.value);
      waitingSize += read.value.byteLength;
      if (
        waitingSize >= WRITE_AT ||
        performance.now() - writtenAt >= WRITE_EVERY
      )
        await write();
    }
    await write();
    if (cut === null && at === 0) await files.replace(name, new Uint8Array(0));
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    return {
      _tag: 'Refused',
      why: `The file could not be saved: ${wordsOf(error)}`,
    };
  }
  if (signal.aborted) return { _tag: 'Stopped' };
  return cut === null ? { _tag: 'Whole', size: at } : { _tag: 'Cut', why: cut };
};
