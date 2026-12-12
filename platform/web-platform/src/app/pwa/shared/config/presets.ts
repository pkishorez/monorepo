import type { StrategyRule } from './strategy/index.js';

export const PRESET_NAMES = ['app', 'content'] as const;
export type PresetName = (typeof PRESET_NAMES)[number];

interface Preset {
  readonly strategies: ReadonlyArray<StrategyRule>;
}

const DAY_SECONDS = 24 * 60 * 60;

const DATA: StrategyRule = {
  match: { origin: 'same-origin', pathPrefix: '/_kabuki/data/' },
  strategy: 'cache-first',
  cacheName: 'data',
  maxEntries: 500,
};

export const PRESETS: Record<PresetName, Preset> = {
  app: {
    strategies: [
      DATA,
      {
        match: { origin: 'same-origin', destination: ['image'] },
        strategy: 'cache-first',
        cacheName: 'images',
        maxEntries: 200,
        maxAgeSeconds: 30 * DAY_SECONDS,
      },
    ],
  },
  content: {
    strategies: [
      DATA,
      {
        match: { origin: 'same-origin', destination: ['image'] },
        strategy: 'stale-while-revalidate',
        cacheName: 'images',
        maxEntries: 300,
        maxAgeSeconds: 30 * DAY_SECONDS,
      },
    ],
  },
};
