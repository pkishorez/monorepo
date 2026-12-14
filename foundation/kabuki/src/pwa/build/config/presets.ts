import type { StrategyRule } from './strategy.ts';

export const PRESET_NAMES = ['app', 'content'] as const;
export type PresetName = (typeof PRESET_NAMES)[number];

interface Preset {
  readonly strategies: ReadonlyArray<StrategyRule>;
}

const DAY_SECONDS = 24 * 60 * 60;

const STATIC_DATA_SWR: StrategyRule = {
  match: {
    origin: 'same-origin',
    pattern: '^[^?#]*/_data/[^?#]+\\.json(?:[?#]|$)',
  },
  strategy: 'stale-while-revalidate',
  cacheName: 'data',
  maxEntries: 500,
};

export const PRESETS: Record<PresetName, Preset> = {
  app: {
    strategies: [
      STATIC_DATA_SWR,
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
      STATIC_DATA_SWR,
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
