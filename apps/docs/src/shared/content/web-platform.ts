/*
 * web-platform's table of contents. Its docs follow the new UI as it is
 * built: its foundations, its components, then how they compose. Only
 * written pages are listed, so a section appears once it has one. A
 * page's slug is its URL under /web-platform.
 */

import { contents } from './contents.ts';
import type { SlugOf, Written } from './contents.ts';

const TABLE = [
  {
    title: 'Foundations',
    path: '@kestack/web-platform/ui/foundations',
    groups: [
      {
        docs: [
          {
            slug: 'tokens',
            title: 'Tokens',
            summary: 'Every color: what it is, and where it is used.',
          },
          {
            slug: 'type',
            title: 'Type',
            summary: 'Two families and six roles: how every word is set.',
          },
          {
            slug: 'motion',
            title: 'Motion',
            summary: 'Three curves, four durations and one spring.',
          },
        ],
      },
    ],
  },
  {
    title: 'Components',
    path: '@kestack/web-platform/ui/components/*',
    groups: [
      {
        docs: [
          {
            slug: 'button',
            title: 'Button',
            summary: 'Runs an action, and shows when it is working.',
          },
        ],
      },
    ],
  },
  {
    title: 'Composition',
    groups: [
      {
        docs: [
          {
            slug: 'composition',
            title: 'Principles',
            summary: 'How components combine into a screen.',
          },
        ],
      },
    ],
  },
] as const satisfies Written;

export const WEB_PLATFORM_CONTENTS = contents(TABLE);

/** A web-platform docs page's slug: what its URL ends with. */
export type WebPlatformSlug = SlugOf<typeof TABLE>;
