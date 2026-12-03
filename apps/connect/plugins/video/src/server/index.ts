import { Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { VideoPlugin } from '../plugin.ts';
import { serveVideos } from './serve.ts';
import { realClaude } from './services/claude/real/index.ts';
import { diskFromEnv } from './services/disk/real/index.ts';
import { realMachine } from './services/machine/real/index.ts';
import { realMedia } from './services/media/real/index.ts';
import { ProgramsReal } from './services/programs/real/index.ts';
import { sherpa } from './services/speech/real/index.ts';
import { realYouTube } from './services/youtube/real/index.ts';

const realEdges = Layer.mergeAll(
  realYouTube,
  realMedia,
  realClaude,
  sherpa(),
  realMachine,
).pipe(Layer.provide(ProgramsReal), Layer.provideMerge(diskFromEnv));

export default Plugin.server(VideoPlugin, serveVideos(realEdges));
