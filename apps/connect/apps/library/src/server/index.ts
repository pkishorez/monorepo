import { Layer } from 'effect';
import { makeLibraryServer } from './library-server.ts';
import { programsLayer } from './services/programs/real/index.ts';
import { editorLayer } from './services/steps/services/editor/real/index.ts';
import { mediaLayer } from './services/steps/services/media/real/index.ts';
import { speechLayer } from './services/steps/services/speech/real/index.ts';
import { youtubeLayer } from './services/steps/services/youtube/real/index.ts';

const outsideLayer = Layer.mergeAll(
  youtubeLayer,
  mediaLayer,
  speechLayer,
  editorLayer(),
).pipe(Layer.provideMerge(programsLayer));

export const libraryServer = makeLibraryServer(outsideLayer);
