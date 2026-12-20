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
