import { Page } from '@kestack/kabuki/routing';
import { Schema } from 'effect';
import { about } from '../shared/content/index.ts';

export const EXAMPLES = {
  inbox: [
    'Clear an inbox',
    'Swipe a task right, undo it, then finish the list.',
  ],
  tabs: [
    'Sort a reading list',
    'Swipe between tabs, scroll each list and swipe a row back into the queue.',
  ],
  offline: [
    'Keep a lesson offline',
    'Interrupt a download, reconnect and retry. Check what opens offline.',
  ],
  reader: [
    'Read a saved website',
    'Open a link, scroll inside the website and close it from the bottom.',
  ],
  video: [
    'Watch a lesson',
    'Seek, toggle captions and swipe between notes. Drag the video down to close.',
  ],
  library: [
    'Return to your library',
    'Open a video or website from a scrolled list. Check that the right tab, row and playback position survive.',
  ],
} as const;

export type ExampleName = keyof typeof EXAMPLES;

export const Example = Page.define({
  path: '/examples/:example',
  params: {
    example: Schema.Literals(
      Object.keys(EXAMPLES) as [ExampleName, ...ExampleName[]],
    ),
  },
  metadata: ({ example }) =>
    about(
      '/web-platform/examples/' + example,
      EXAMPLES[example][0],
      EXAMPLES[example][1],
    ),
});
export const ExampleLive = Example.build();
