import { Layer } from 'effect';
import { Chromium } from '../contract/index.js';
import { openPage } from './open.js';
import { download, isDownloaded } from './program.js';

export const chromiumLayer = Layer.succeed(Chromium)({
  isDownloaded,
  download,
  open: openPage,
});
