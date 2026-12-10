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

/**
 * Where the deck's World is on a slide: the camera, the particle form, the palette.
 * Shots add up: a slide's shot is merged over every shot before it, so a slide names only what changes.
 */
export interface Shot {
  /** Camera position. */
  readonly camera?: Vec3;
  /** The point the camera looks at. */
  readonly target?: Vec3;
  readonly fov?: number;
  /** Camera roll in radians. */
  readonly roll?: number;
  /** The particle form to morph into: a key of the `forms` given to `ParticleMorph`. */
  readonly form?: string;
  /** Particle colours: the two ends of each form's tone. */
  readonly palette?: readonly [string, string];
  /** How much the particles swirl in the flow field (0 still, 1 lively). */
  readonly swirl?: number;
  /** How fast the particle cloud turns, in radians a second. */
  readonly spin?: number;
  /** Bloom strength. */
  readonly glow?: number;
  /** Colour of the PointerLight. */
  readonly light?: string;
  /** Seconds the camera takes to settle (smooth-damp time). */
  readonly flight?: number;
  /** Anything else a deck's own world pieces read with `useShot()`. */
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
  /** Where the deck's World goes on this slide; a list gives one shot per step. */
  readonly shot?: Shot | ReadonlyArray<Shot>;
  readonly render: (state: SlideState) => ReactNode;
}

export interface Deck {
  readonly title: string;
  readonly description?: string;
  readonly theme?: Partial<Theme>;
  readonly fonts?: ReadonlyArray<string>;
  readonly transition?: Transition;
  /** A component mounted once behind every slide, so the deck flies instead of cutting: one that renders a `World`. */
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

/** The shot a deck is at: every slide's shots up to this place, merged in order. */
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
