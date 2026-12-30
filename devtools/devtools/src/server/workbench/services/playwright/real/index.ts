import { Effect, Layer } from 'effect';
import { Playwright } from '../contract/index.js';
import { makeOpen } from './open.js';
import { download, isDownloaded } from './program.js';

export const playwrightLayer = Layer.effect(Playwright)(
  Effect.map(makeOpen, (open) => ({ isDownloaded, download, open })),
);
