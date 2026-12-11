import { createHash } from 'node:crypto';

export const MAX_BYTES = 1024 * 1024 * 1024;

const CHUNK = 64 * 1024;

const fill = (into: Uint8Array, from: number) => {
  for (let index = 0; index < into.length; index++)
    into[index] = Math.imul(from + index, 2654435761) >>> 24;
  return into;
};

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
