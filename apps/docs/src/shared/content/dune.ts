/*
 * dune's table of contents: how to start, then its two Parts, the canvas
 * and lamps in React, and the effects that light them. Only written pages
 * are listed. A page's slug is its URL under /dune.
 */

import { contents } from './contents.ts';
import type { SlugOf, Written } from './contents.ts';

const TABLE = [
  {
    title: 'Get started',
    groups: [
      {
        docs: [
          {
            slug: 'introduction',
            title: 'Introduction',
            summary: 'Real HTML in a canvas, lit by shaders, still real.',
          },
          {
            slug: 'quick-start',
            title: 'Quick start',
            summary: 'Install it, wrap a card, move the light.',
          },
        ],
      },
    ],
  },
  {
    title: 'Canvas',
    path: '@kestack/dune/react',
    groups: [
      {
        docs: [
          {
            slug: 'html-canvas',
            title: 'HtmlCanvas',
            summary: 'The canvas your HTML is drawn into, and its props.',
          },
          {
            slug: 'light',
            title: 'Light',
            summary:
              'The pointer on a desk, the tilt on a phone: one light per page.',
          },
          {
            slug: 'lamps',
            title: 'Lamps',
            summary: 'Any element that gives off light of its own.',
          },
        ],
      },
      {
        title: 'Where it runs',
        docs: [
          {
            slug: 'support',
            title: 'Browser support',
            summary:
              'Where the canvas draws, and the plain HTML everywhere else.',
          },
        ],
      },
    ],
  },
  {
    title: 'Effects',
    path: '@kestack/dune',
    groups: [
      {
        docs: [
          {
            slug: 'lighting',
            title: 'Lighting',
            summary: 'Cards that rise, cast shadows and keep their colour.',
          },
          {
            slug: 'your-effect',
            title: 'Your own effect',
            summary: 'One GLSL function with typed Params.',
          },
          {
            slug: 'inputs',
            title: 'Shader inputs',
            summary: 'Everything an effect can read, each frame.',
          },
        ],
      },
    ],
  },
] as const satisfies Written;

export const DUNE_CONTENTS = contents(TABLE);

/** A dune docs page's slug: what its URL ends with. */
export type DuneSlug = SlugOf<typeof TABLE>;
