import { Effect, Layer, Schema, Stream } from 'effect';
import { Base64 } from 'effect/encoding';
import { Fake } from '@kestack/kabuki/fake';
import { ShownFiles } from '../contract/index.ts';
import { fileFinder, linksWith } from '../shared/index.ts';

const OTHER = 'application/octet-stream';

export const shownFiles = Fake.make({
  name: 'shownFiles',
  state: Schema.Struct({}),
  initial: {},
  controls: {},
  layer: () =>
    Layer.effect(ShownFiles)(
      Effect.map(fileFinder, ({ find }) => ({
        links: linksWith(find, ({ file }) =>
          Stream.mkUint8Array(file.read({ at: 0, bytes: file.bytes })).pipe(
            Effect.orDie,
            Effect.map(
              (data) =>
                `data:${file.isInline ? file.mediaType : OTHER};base64,${Base64.encode(data)}`,
            ),
          ),
        ),
        open: () => Effect.succeed(null),
      })),
    ),
});
