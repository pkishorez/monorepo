import type { ComponentType, ReactNode } from 'react';

export type Transition =
  | 'fade'
  | 'slide'
  | 'rise'
  | 'zoom'
  | 'blur'
  | 'flip'
  | 'flow'
  | 'none';

export type Vec3 = readonly [number, number, number];

export interface Shot {
  readonly camera?: Vec3;
  readonly target?: Vec3;
  readonly fov?: number;
  readonly roll?: number;
  readonly form?: string;
  readonly palette?: readonly [string, string];
  readonly swirl?: number;
  readonly spin?: number;
  readonly glow?: number;
  readonly light?: string;
  readonly flight?: number;
  readonly [extra: string]: unknown;
}

export interface Theme {
  readonly background: string;
  readonly foreground: string;
  readonly muted: string;
  readonly accent: string;
  readonly accent2: string;
  readonly font: string;
  readonly display: string;
  readonly mono: string;
}

export interface SlideState {
  readonly index: number;
  readonly step: number;
  readonly steps: number;
  readonly active: boolean;
  readonly direction: 1 | -1;
}

export interface Slide {
  readonly title?: string;
  readonly notes?: string;
  readonly steps?: number;
  readonly transition?: Transition;
  readonly background?: string;
  readonly shot?: Shot | ReadonlyArray<Shot>;
  readonly render: (state: SlideState) => ReactNode;
}

export interface Deck {
  readonly title: string;
  readonly description?: string;
  readonly theme?: Partial<Theme>;
  readonly fonts?: ReadonlyArray<string>;
  readonly transition?: Transition;
  readonly world?: ComponentType;
  readonly slides: ReadonlyArray<Slide>;
}

export const defaultTheme: Theme = {
  background: '#07070a',
  foreground: '#f4f4f5',
  muted: '#a1a1aa',
  accent: '#7dd3fc',
  accent2: '#f0abfc',
  font: '"Inter Variable", "Inter", ui-sans-serif, system-ui, sans-serif',
  display: '"Inter Variable", "Inter", ui-sans-serif, system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, "SF Mono", Menlo, monospace',
};

export const defineDeck = (deck: Deck): Deck => deck;

export const slide = (slide: Slide): Slide => slide;

export const WIDTH = 1920;
export const HEIGHT = 1080;

export const shotAt = (deck: Deck, slide: number, step: number): Shot => {
  let merged: Shot = {};
  deck.slides.forEach((each, index) => {
    if (index > slide || each.shot === undefined) return;
    const list: ReadonlyArray<Shot> = Array.isArray(each.shot)
      ? each.shot
      : [each.shot as Shot];
    const upTo =
      index < slide ? list.length - 1 : Math.min(step, list.length - 1);
    for (let at = 0; at <= upTo; at += 1) merged = { ...merged, ...list[at] };
  });
  return merged;
};
