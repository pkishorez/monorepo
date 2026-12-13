import { Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import { claude } from './claude.ts';
import { ffmpeg } from './ffmpeg.ts';
import { libraryServer, TOOLS } from './library/index.ts';
import { pagesOver } from './pages.ts';
import { sherpa } from './sherpa.ts';
import { installLine, onPath, ytDlp } from './yt-dlp.ts';

export default libraryServer(
  Layer.mergeAll(
    ytDlp,
    onPath,
    ffmpeg,
    sherpa(),
    claude,
    pagesOver((url, init) => globalThis.fetch(url, init)),
  ),
  TOOLS.map((tool) =>
    Plugin.hasProgram(
      tool,
      `${tool} is not installed. Run: ${installLine(process.platform, [tool])}`,
    ),
  ),
);
