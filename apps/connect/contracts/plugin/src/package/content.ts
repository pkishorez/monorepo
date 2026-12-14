import { Effect } from 'effect';
import { packageHash } from './manifest.js';

const encoder = new TextEncoder();

export const contentHash = (
  files: ReadonlyMap<string, Uint8Array>,
): Effect.Effect<string> =>
  Effect.gen(function* () {
    const lines: Array<string> = [];
    for (const path of [...files.keys()].sort())
      lines.push(`${path}\0${yield* packageHash(files.get(path)!)}\n`);
    return yield* packageHash(encoder.encode(lines.join('')));
  });
