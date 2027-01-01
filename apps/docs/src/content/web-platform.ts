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
            slug: 'density',
            title: 'Density',
            summary: 'Sizes and control text that follow the pointer.',
          },
          {
            slug: 'motion',
            title: 'Motion',
            summary: 'Three curves, four durations and one spring.',
          },
        ],
      },
      {
        docs: [
          {
            slug: 'layers',
            title: 'Layers',
            summary: 'Which thing sits over which: the only z-index values.',
          },
          {
            slug: 'depth',
            title: 'Depth',
            summary: 'Shadows for what floats, and the hairline.',
          },
          {
            slug: 'corners',
            title: 'Corners',
            summary: 'Five corner roles from one radius, and how they nest.',
          },
          {
            slug: 'theme',
            title: 'Theme',
            summary:
              'The theme a page shows: kept, set before paint, switched.',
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
        title: 'Actions',
        docs: [
          {
            slug: 'button',
            title: 'Button',
            summary: 'Runs an action, and shows when it is working.',
          },
          {
            slug: 'menu',
            title: 'Menu',
            summary: 'A list of actions behind a button.',
          },
          {
            slug: 'context-menu',
            title: 'Context menu',
            summary:
              'The actions on a thing, from a long press or a right-click.',
          },
          {
            slug: 'command',
            title: 'Command',
            summary: 'Search a list of commands; a palette in a dialog.',
          },
        ],
      },
      {
        title: 'Copying',
        docs: [
          {
            slug: 'copy-button',
            title: 'Copy button',
            summary: 'Copies text, and says for a moment whether it worked.',
          },
        ],
      },
      {
        title: 'Navigation',
        docs: [
          {
            slug: 'tabs',
            title: 'Tabs',
            summary: 'Sections of one place, a swipe apart.',
          },
        ],
      },
      {
        title: 'Fields',
        docs: [
          {
            slug: 'field',
            title: 'Field',
            summary: 'A label, a hint and an error around a control.',
          },
          {
            slug: 'input',
            title: 'Input',
            summary: 'Short text typed in one line.',
          },
          {
            slug: 'select',
            title: 'Select',
            summary: 'One value picked from a list.',
          },
        ],
      },
      {
        title: 'Choices',
        docs: [
          {
            slug: 'checkbox',
            title: 'Checkbox',
            summary: 'Something chosen or not, saved with the form.',
          },
          {
            slug: 'radio-group',
            title: 'Radio group',
            summary: 'One of a few options, all in view.',
          },
          {
            slug: 'switch',
            title: 'Switch',
            summary: 'A setting on or off, applied at once.',
          },
          {
            slug: 'slider',
            title: 'Slider',
            summary: 'One value along a line, dragged or pressed.',
          },
        ],
      },
      {
        title: 'In a row',
        docs: [
          {
            slug: 'segmented-control',
            title: 'Segmented control',
            summary: 'One of a few options in a row, applied at once.',
          },
        ],
      },
      {
        title: 'Over the page',
        docs: [
          {
            slug: 'popover',
            title: 'Popover',
            summary: 'A small panel about one control, beside it.',
          },
          {
            slug: 'dialog',
            title: 'Dialog',
            summary: 'A side task over the page; a drawer on a phone.',
          },
          {
            slug: 'drawer',
            title: 'Drawer',
            summary: 'On a phone, a sheet from the bottom that a swipe closes.',
          },
        ],
      },
      {
        title: 'Hints and folds',
        docs: [
          {
            slug: 'tooltip',
            title: 'Tooltip',
            summary: 'A few words that name a control, on pointing at it.',
          },
          {
            slug: 'collapsible',
            title: 'Collapsible',
            summary: 'A line that shows and hides what is under it.',
          },
        ],
      },
      {
        title: 'Feedback',
        docs: [
          {
            slug: 'toast',
            title: 'Toast',
            summary: 'A short message about something that just happened.',
          },
          {
            slug: 'spinner',
            title: 'Spinner',
            summary: 'Work under way, for an unknown time.',
          },
          {
            slug: 'roll',
            title: 'Roll',
            summary: 'Words or an icon that change in place.',
          },
          {
            slug: 'loader',
            title: 'Loader',
            summary: 'Covers a screen until all of it is ready.',
          },
          {
            slug: 'progress',
            title: 'Progress',
            summary: 'How far work has come, as a bar that fills.',
          },
          {
            slug: 'iframe',
            title: 'IFrame',
            summary: 'Another page, shown once it has loaded.',
          },
        ],
      },
      {
        title: 'Placeholders',
        docs: [
          {
            slug: 'skeleton',
            title: 'Skeleton',
            summary: 'The shape of content while it loads.',
          },
          {
            slug: 'empty',
            title: 'Empty',
            summary: 'What a place shows when it has nothing yet.',
          },
        ],
      },
      {
        title: 'Display',
        docs: [
          {
            slug: 'badge',
            title: 'Badge',
            summary: 'A short label on something, read and never pressed.',
          },
          {
            slug: 'avatar',
            title: 'Avatar',
            summary: 'A person as a circle: their picture, or their initial.',
          },
          {
            slug: 'resizable',
            title: 'Resizable',
            summary: 'Panes a person drags apart, for a dense desktop tool.',
          },
          {
            slug: 'kbd',
            title: 'Kbd',
            summary: 'A key or a shortcut, shown as a key cap.',
          },
          {
            slug: 'brand-icons',
            title: 'Brand icons',
            summary: 'The logos of Claude, ChatGPT, Gemini and others.',
          },
          {
            slug: 'scroll-area',
            title: 'Scroll area',
            summary: 'A region that scrolls inside itself, with a thin bar.',
          },
        ],
      },
    ],
  },
  {
    title: 'Blocks',
    path: '@kestack/web-platform/ui/blocks/*',
    groups: [
      {
        docs: [
          {
            slug: 'app-shell',
            title: 'App Shell',
            summary:
              'An app’s screen put together from a Sidebar, a Page with its Header, and a Tab Bar.',
          },
          {
            slug: 'account-switcher',
            title: 'Account Switcher',
            summary: 'Who is signed in, and a menu to switch, add or sign out.',
          },
          {
            slug: 'immersive-view',
            title: 'Immersive view',
            summary:
              'Open an item full screen and choose where a drag can dismiss it.',
          },
          {
            slug: 'theme-picker',
            title: 'Theme picker',
            summary: 'Choose a palette from a menu of live previews.',
          },
          {
            slug: 'gallery',
            title: 'Gallery',
            summary: 'Things on the page, opened over it to look at closely.',
          },
          {
            slug: 'watch',
            title: 'Watch',
            summary:
              'A video’s own page, which a swipe shrinks into a mini player that keeps playing.',
          },
          {
            slug: 'list',
            title: 'List',
            summary:
              'Rows edge to edge, a hairline between them where the text starts.',
          },
          {
            slug: 'sidebar',
            title: 'Sidebar',
            summary:
              'A column on a wide screen, a drawer a swipe pulls out on a phone.',
          },
        ],
      },
      {
        title: 'Reading',
        docs: [
          {
            slug: 'markdown',
            title: 'Markdown',
            summary: 'Calm prose from Markdown, a block at a time.',
          },
          {
            slug: 'code',
            title: 'Code',
            summary: 'Source highlighted, and a change to a file as a diff.',
          },
          {
            slug: 'chat',
            title: 'Chat',
            summary:
              'A conversation: thousands of messages drawn a few at a time, and the composer.',
          },
          {
            slug: 'prompt-editor',
            title: 'Prompt editor',
            summary:
              'Where a prompt is written: plain text, a picker at the caret that puts in chips, files handed on.',
          },
        ],
      },
      {
        title: 'Touch',
        docs: [
          {
            slug: 'thumb-picker',
            title: 'Thumb Picker',
            summary:
              'A thumb held still and a finger swiping walk to any place in the app.',
          },
          {
            slug: 'stack',
            title: 'Stack',
            summary:
              'One thing opened from a list: a page that slides in, and swipes back.',
          },
          {
            slug: 'trail',
            title: 'Trail',
            summary:
              'Screens opened one from another: side by side, or a swipe apart on a phone.',
          },
          {
            slug: 'swipe-row',
            title: 'Swipe Row',
            summary:
              'A row a finger swipes away, as the fast way to its one action.',
          },
        ],
      },
      {
        title: 'Status',
        docs: [
          {
            slug: 'status-dot',
            title: 'Status dot',
            summary: 'A live state as a dot, beside the words that say it.',
          },
          {
            slug: 'voice-field',
            title: 'Voice field',
            summary: 'Dots that move with a voice, while the app listens.',
          },
          {
            slug: 'freshness',
            title: 'Freshness',
            summary: 'How long ago, said the way a phone says it.',
          },
          {
            slug: 'page-message',
            title: 'Page message',
            summary: 'What a whole page says when it has nothing to show.',
          },
          {
            slug: 'stale-banner',
            title: 'Stale banner',
            summary: 'One sentence over a screen that shows a saved copy.',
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
  {
    title: 'Examples',
    groups: [
      {
        docs: [
          {
            slug: 'examples',
            title: 'Full-screen examples',
            summary:
              'Try complete interactions in a new tab, from a single swipe to a media library.',
          },
        ],
      },
    ],
  },
] as const satisfies Written;

export const WEB_PLATFORM_CONTENTS = contents(TABLE);

export type WebPlatformSlug = SlugOf<typeof TABLE>;
