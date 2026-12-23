import { Effect, Layer } from 'effect';
import type { FileSystem } from 'effect';
import { defineAppServer } from '@kestack/connect-sdk/server';
import { Runtime } from '@kestack/kabuki';
import { Items } from './actor-items/index.ts';
import { libraryTable } from './db/index.ts';
import { LibraryContract } from './rpc/library/contract/index.ts';
import { handlersForLibraryUi } from './rpc/library/real/index.ts';
import { Files } from './services/files/contract/index.ts';
import { filesLayer } from './services/files/real/index.ts';
import type { Programs } from './services/programs/contract/index.ts';
import type { Shelf } from './services/shelf/contract/index.ts';
import { shelfLayer } from './services/shelf/real/index.ts';
import type { Steps } from './services/steps/contract/index.ts';
import { stepsLayer } from './services/steps/real/index.ts';
import type { Editor } from './services/steps/services/editor/contract/index.ts';
import type { Media } from './services/steps/services/media/contract/index.ts';
import type { Speech } from './services/steps/services/speech/contract/index.ts';
import type { Youtube } from './services/steps/services/youtube/contract/index.ts';

export const makeLibraryServer = (
  outside: Layer.Layer<Outside, never, Files | FileSystem.FileSystem>,
) =>
  defineAppServer({
    contract: LibraryContract,
    table: libraryTable,
    files: (path) =>
      Effect.provide(
        Effect.flatMap(Files, ({ served }) => served(path)),
        filesLayer,
      ),
    handlers: Layer.unwrap(
      Effect.gen(function* () {
        const services = yield* Effect.context<Programs | Shelf | Steps>();
        const { root } = yield* Runtime.scoped(Items, {
          layer: Layer.succeedContext(services),
        });
        return handlersForLibraryUi(root);
      }),
    ).pipe(
      Layer.provide(stepsLayer),
      Layer.provide(outside),
      Layer.provide(shelfLayer),
      Layer.provide(filesLayer),
    ),
  });

export type Outside = Programs | Youtube | Media | Speech | Editor;
