import { Plugin } from '@kestack/connect-plugin';
import { realEdges } from './edges/real.ts';
import { VideoPlugin } from './plugin.ts';
import { serveVideos } from './videos/index.ts';

export default Plugin.server(VideoPlugin, serveVideos(realEdges));
