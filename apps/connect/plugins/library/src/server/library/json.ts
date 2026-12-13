import { Effect, Option, Schema, Stream } from 'effect';
import type { FilesService } from '@kestack/connect-plugin/server';

const joined = (chunks: ReadonlyArray<Uint8Array>) => {
  const all = new Uint8Array(
    chunks.reduce((size, { length }) => size + length, 0),
  );
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  return all;
};

export const readJson = <A>(
  files: FilesService,
  path: string,
  schema: Schema.Codec<A, unknown>,
) =>
  Stream.runCollect(files.read(path)).pipe(
    Effect.map((chunks) =>
      new TextDecoder().decode(joined(Array.from(chunks))),
    ),
    Effect.flatMap((text) =>
      Effect.try({ try: () => JSON.parse(text) as unknown, catch: () => null }),
    ),
    Effect.flatMap((json) => Schema.decodeUnknownEffect(schema)(json)),
    Effect.option,
    Effect.map(Option.getOrNull),
  );

export const writeJson = (files: FilesService, path: string, value: unknown) =>
  files.write(path, new TextEncoder().encode(JSON.stringify(value)));
