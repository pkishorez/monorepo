import { Effect } from 'effect';

const ENDS = 64 * 1024;

export const printOf = (bytes: Blob) =>
  Effect.tryPromise(async () => {
    const ends = new Blob([bytes.slice(0, ENDS), bytes.slice(-ENDS)]);
    const hash = await crypto.subtle.digest(
      'SHA-256',
      await ends.arrayBuffer(),
    );
    return Array.from(new Uint8Array(hash), (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('');
  }).pipe(Effect.orElseSucceed(() => null));
