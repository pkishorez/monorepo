import { Layer } from 'effect';
import { libraryServer } from './server/index.ts';
import { ytDlp } from './server/services/downloader/real/index.ts';
import { sherpa } from './server/services/ears/real/index.ts';
import { claude } from './server/services/judge/real/index.ts';
import { pagesOver, pinnedFetch } from './server/services/pages/real/index.ts';
import { checks, onPath } from './server/services/setup/real/index.ts';
import { ffmpeg } from './server/services/workshop/real/index.ts';

export default libraryServer({
  checks,
  tools: Layer.mergeAll(
    ytDlp,
    onPath,
    ffmpeg,
    sherpa(),
    claude,
    pagesOver(pinnedFetch),
  ),
});
