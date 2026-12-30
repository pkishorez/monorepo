import { Layer } from 'effect';
import { Playwright } from '../contract/index.js';
import { openPage } from './open.js';
import { download, isDownloaded } from './program.js';

export const playwrightLayer = Layer.succeed(Playwright)({
  isDownloaded,
  download,
  open: openPage,
});
