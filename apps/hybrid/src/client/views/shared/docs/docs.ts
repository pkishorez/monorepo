import haptics from './haptics.md?raw';
import signIn from './sign-in.md?raw';

export type Level = 'yes' | 'limited' | 'no';

export const PLATFORMS = [
  'Android browser',
  'iPhone browser',
  'Desktop browser',
  'Android app',
  'iOS app',
  'Mac app',
  'Windows & Linux app',
] as const;

export interface Doc {
  readonly markdown: string;
  readonly abilities: ReadonlyArray<string>;
  readonly platforms: ReadonlyArray<{
    readonly levels: ReadonlyArray<Level>;
    readonly note?: string;
  }>;
}

export const DOCS = {
  haptics: {
    markdown: haptics,
    abilities: ['Taps', 'Outcomes'],
    platforms: [
      { levels: ['limited', 'limited'], note: 'Longer buzzes for stronger' },
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
      { levels: ['yes', 'yes'], note: 'The vibrator, in the same shapes' },
      { levels: ['yes', 'yes'], note: 'The Taptic Engine' },
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
    ],
  },
  signIn: {
    markdown: signIn,
    abilities: ['Sign in', 'System sheet'],
    platforms: [
      { levels: ['yes', 'no'], note: 'Leaves the page and comes back' },
      { levels: ['yes', 'no'], note: 'Leaves the page and comes back' },
      { levels: ['yes', 'no'], note: 'Leaves the page and comes back' },
      { levels: ['no', 'no'], note: 'Waits for the sign-in plugin' },
      { levels: ['no', 'no'], note: 'Waits for the sign-in plugin' },
      { levels: ['no', 'no'], note: 'Waits for the sign-in plugin' },
      { levels: ['no', 'no'], note: 'Waits for the sign-in plugin' },
    ],
  },
} as const satisfies Record<string, Doc>;

const SAID: Record<string, string> = {
  NothingToFeel: 'This device can’t vibrate: a computer has no way to.',
  IphoneBrowser:
    'The iPhone’s browsers can’t vibrate. Open the Hybrid app on the iPhone.',
  BrowserCannotVibrate: 'This browser can’t vibrate.',
  AppLacksPlugin: 'This build of the app doesn’t include it. Update the app.',
  Allowed: 'You allowed it.',
  'Not asked yet': 'Press Allow to see the system’s prompt.',
  'Turned off in settings':
    'You said no. Turn it back on in your browser’s or your device’s settings.',
};

export const said = (variant: string, detail: string): string =>
  SAID[`${variant}.${detail}`] ??
  SAID[detail] ??
  detail.replace(/([a-z])([A-Z])/g, '$1 $2');
