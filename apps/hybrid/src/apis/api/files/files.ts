import { createHash } from 'node:crypto';

/*
 * Files made up on request: `bytes` long, each byte worked out from its
 * offset alone, so any range of any size is the same bytes every time and
 * its SHA-256 can be worked out again. Sent in chunks as they are made,
 * never held whole, and at `kbps` kilobits a second when it is set.
 */

/** The largest file it makes: 1 GiB. */
export const MAX_BYTES = 1024 * 1024 * 1024;

const CHUNK = 64 * 1024;

/** The byte at `offset`: the top byte of a multiplicative hash of it. */
const fill = (into: Uint8Array, from: number) => {
  for (let index = 0; index < into.length; index++)
    into[index] = Math.imul(from + index, 2654435761) >>> 24;
  return into;
};

/** The bytes from `start` up to, not including, `end`, chunk by chunk, paced to `kbps` if set. */
export const stream = (
  start: number,
  end: number,
  kbps: number | null,
): ReadableStream<Uint8Array> => {
  let at = start;
  const perSecond = kbps === null ? null : kbps * 125;
  const size =
    perSecond === null
      ? CHUNK
      : Math.max(1024, Math.min(CHUNK, Math.floor(perSecond / 8)));
  return new ReadableStream({
    pull: async (controller) => {
      if (at >= end) return controller.close();
      const chunk = fill(new Uint8Array(Math.min(size, end - at)), at);
      at += chunk.length;
      if (perSecond !== null)
        await new Promise((done) =>
          setTimeout(done, (chunk.length / perSecond) * 1000),
        );
      controller.enqueue(chunk);
    },
  });
};

const hashes = new Map<number, string>();

/** The hex SHA-256 of the whole file of `bytes`, kept once worked out. */
export const sha256 = (bytes: number): string => {
  const known = hashes.get(bytes);
  if (known !== undefined) return known;
  const hash = createHash('sha256');
  const chunk = new Uint8Array(CHUNK);
  for (let at = 0; at < bytes; at += CHUNK) {
    const part = at + CHUNK > bytes ? chunk.subarray(0, bytes - at) : chunk;
    hash.update(fill(part, at));
  }
  const hex = hash.digest('hex');
  hashes.set(bytes, hex);
  return hex;
};

/** A `Range` header's one range over a file of `bytes`: `[start, end)`, `null` with none, `'unsatisfiable'` past the end. */
export const rangeOf = (
  header: string | null,
  bytes: number,
): readonly [number, number] | null | 'unsatisfiable' => {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return null;
  const [, first = '', last = ''] = match;
  if (first === '' && last === '') return null;
  if (first === '') {
    const suffix = Math.min(Number(last), bytes);
    return suffix === 0 ? 'unsatisfiable' : [bytes - suffix, bytes];
  }
  const start = Number(first);
  const end = last === '' ? bytes : Math.min(Number(last) + 1, bytes);
  return start >= bytes || end <= start ? 'unsatisfiable' : [start, end];
};
