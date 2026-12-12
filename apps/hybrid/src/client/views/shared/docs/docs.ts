import deskIsland from './desk-island.md?raw';
import downloads from './downloads.md?raw';
import haptics from './haptics.md?raw';
import liveActivity from './live-activity.md?raw';
import liveStatus from './live-status.md?raw';
import liveUpdate from './live-update.md?raw';
import location from './location.md?raw';
import notifications from './notifications.md?raw';
import share from './share.md?raw';
import signIn from './sign-in.md?raw';
import sync from './sync.md?raw';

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
    abilities: ['Taps and outcomes', 'Buzz'],
    platforms: [
      { levels: ['no', 'yes'], note: 'Chrome’s Vibration API' },
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
      { levels: ['yes', 'yes'], note: 'The vibrator’s effects' },
      { levels: ['yes', 'yes'], note: 'The Taptic Engine' },
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
    ],
  },
  location: {
    markdown: location,
    abilities: ['Ask', 'Read once', 'Follow', 'With the app closed'],
    platforms: [
      { levels: ['yes', 'yes', 'yes', 'no'] },
      { levels: ['yes', 'yes', 'yes', 'no'] },
      {
        levels: ['yes', 'limited', 'limited', 'no'],
        note: 'From Wi-Fi, often hundreds of metres off',
      },
      { levels: ['yes', 'yes', 'yes', 'no'] },
      { levels: ['yes', 'yes', 'yes', 'no'] },
      {
        levels: ['yes', 'limited', 'limited', 'no'],
        note: 'From Wi-Fi, through macOS',
      },
      {
        levels: ['yes', 'limited', 'limited', 'no'],
        note: 'Linux often has no location at all',
      },
    ],
  },
  notifications: {
    markdown: notifications,
    abilities: ['Ask', 'Show now', 'Schedule for later'],
    platforms: [
      { levels: ['yes', 'yes', 'no'] },
      {
        levels: ['limited', 'limited', 'no'],
        note: 'Only once added to the home screen',
      },
      { levels: ['yes', 'yes', 'no'] },
      { levels: ['yes', 'yes', 'yes'] },
      { levels: ['yes', 'yes', 'yes'] },
      { levels: ['yes', 'yes', 'no'], note: 'The system’s own notifications' },
      { levels: ['yes', 'yes', 'no'] },
    ],
  },
  share: {
    markdown: share,
    abilities: ['Share sheet', 'Copy'],
    platforms: [
      { levels: ['yes', 'yes'] },
      { levels: ['yes', 'yes'] },
      {
        levels: ['limited', 'yes'],
        note: 'Safari, Edge, and Chrome on Mac and Windows; not Firefox or Linux',
      },
      { levels: ['yes', 'yes'] },
      { levels: ['yes', 'yes'] },
      {
        levels: ['yes', 'yes'],
        note: 'The share menu: Mail, Messages, AirDrop',
      },
      { levels: ['no', 'yes'] },
    ],
  },
  downloads: {
    markdown: downloads,
    abilities: ['Download', 'Goes on when closed', 'Open the file'],
    platforms: [
      { levels: ['yes', 'yes', 'yes'], note: 'Background Fetch' },
      { levels: ['yes', 'no', 'yes'] },
      {
        levels: ['yes', 'limited', 'yes'],
        note: 'In the background in Chrome and Edge only',
      },
      { levels: ['yes', 'yes', 'yes'], note: 'DownloadManager' },
      { levels: ['yes', 'yes', 'yes'], note: 'A background URLSession' },
      {
        levels: ['yes', 'yes', 'yes'],
        note: 'Keeps going with no window open',
      },
      { levels: ['yes', 'no', 'yes'], note: 'Quits with its last window' },
    ],
  },
  sync: {
    markdown: sync,
    abilities: ['Send', 'Retry', 'Sends when closed'],
    platforms: [
      {
        levels: ['yes', 'yes', 'limited'],
        note: 'Once Chrome is opened again',
      },
      { levels: ['yes', 'yes', 'no'] },
      {
        levels: ['yes', 'yes', 'limited'],
        note: 'In the background in Chrome and Edge only',
      },
      { levels: ['yes', 'yes', 'yes'], note: 'WorkManager' },
      { levels: ['yes', 'yes', 'yes'], note: 'Background URLSession uploads' },
      { levels: ['yes', 'yes', 'no'] },
      { levels: ['yes', 'yes', 'no'] },
    ],
  },
  deskIsland: {
    markdown: deskIsland,
    abilities: ['Show over every app', 'Counts with the window closed'],
    platforms: [
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'], note: 'Live Update instead' },
      { levels: ['no', 'no'], note: 'Live Activity instead' },
      { levels: ['yes', 'yes'], note: 'A floating window' },
      { levels: ['yes', 'yes'], note: 'A floating window' },
    ],
  },
  liveActivity: {
    markdown: liveActivity,
    abilities: ['Dynamic Island & Lock Screen', 'Counts with the app closed'],
    platforms: [
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'], note: 'Live Update instead' },
      { levels: ['yes', 'yes'], note: 'ActivityKit, from iOS 16.2' },
      { levels: ['no', 'no'], note: 'Desk Island instead' },
      { levels: ['no', 'no'], note: 'Desk Island instead' },
    ],
  },
  liveUpdate: {
    markdown: liveUpdate,
    abilities: ['Status bar & Lock Screen', 'Counts with the app closed'],
    platforms: [
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
      { levels: ['no', 'no'] },
      {
        levels: ['yes', 'yes'],
        note: 'An ongoing notification, promoted where Android offers Live Updates',
      },
      { levels: ['no', 'no'], note: 'Live Activity instead' },
      { levels: ['no', 'no'], note: 'Desk Island instead' },
      { levels: ['no', 'no'], note: 'Desk Island instead' },
    ],
  },
  liveStatus: {
    markdown: liveStatus,
    abilities: [
      'Progress, status, timer & lists',
      'Visible when minimized',
      'Automatic fallback',
    ],
    platforms: [
      { levels: ['yes', 'no', 'yes'], note: 'Reactive in-app stream' },
      { levels: ['yes', 'no', 'yes'], note: 'Reactive in-app stream' },
      { levels: ['yes', 'no', 'yes'], note: 'Reactive in-app stream' },
      {
        levels: ['yes', 'yes', 'yes'],
        note: 'Promoted Live Updates (Android 16+) and ongoing notifications',
      },
      {
        levels: ['yes', 'yes', 'yes'],
        note: 'Dynamic Island & Lock Screen Live Activities; local notification fallback',
      },
      {
        levels: ['yes', 'yes', 'yes'],
        note: 'Floating Desk Island pill + Dock progress bar',
      },
      {
        levels: ['yes', 'yes', 'yes'],
        note: 'Floating Desk Island pill + Taskbar progress bar',
      },
    ],
  },
  signIn: {
    markdown: signIn,
    abilities: ['Sign in', 'System sheet'],
    platforms: [
      { levels: ['yes', 'no'], note: 'Leaves the page and comes back' },
      { levels: ['yes', 'no'], note: 'Leaves the page and comes back' },
      { levels: ['yes', 'no'], note: 'Leaves the page and comes back' },
      { levels: ['yes', 'yes'], note: 'A Custom Tab' },
      { levels: ['yes', 'yes'], note: 'ASWebAuthenticationSession' },
      { levels: ['yes', 'yes'], note: 'The default browser' },
      { levels: ['yes', 'yes'], note: 'The default browser' },
    ],
  },
} as const satisfies Record<string, Doc>;

const SAID: Record<string, string> = {
  TapticEngine: 'Through the Taptic Engine.',
  Vibrator: 'Through Android’s vibrator.',
  'Vibration API': 'A plain buzz from the browser: no light or heavy.',
  BrowserLacksVibration: 'This browser can’t vibrate the device.',
  DesktopHasNoHaptics: 'The desktop app has no haptics.',
  AppLacksPlugin: 'This build of the app doesn’t include it. Update the app.',
  Allowed: 'You allowed it.',
  'Not asked yet': 'Press Allow to see the system’s prompt.',
  'Turned off in settings':
    'You said no. Turn it back on in your browser’s or your device’s settings.',
  BrowserLacksGeolocation: 'This browser can’t read a location here.',
  ServicesOff: 'Location services are switched off on this device.',
  'Now or later': 'Now, or at a set time, even with the app closed.',
  Browser: 'Now only: a page can’t schedule one for later.',
  DesktopApp: 'Through the desktop app, only while it’s open.',
  'Background.DesktopApp':
    'The desktop app keeps it going with no window open.',
  InstallFirst:
    'Add this site to your home screen: Safari lets only installed web apps notify.',
  BrowserLacksNotifications: 'This browser has no notifications.',
  iOS: 'Through the iOS share sheet.',
  Android: 'Through Android’s share sheet.',
  WebShare: 'Through the browser’s share sheet.',
  macOS: 'Through the macOS share menu.',
  Clipboard: 'No share sheet here, so it copies instead.',
  BackgroundFetch: 'Background Fetch carries it on after the page closes.',
  URLSession: 'A background URLSession carries it on.',
  DownloadManager: 'Android’s DownloadManager carries it on.',
  BrowserLacksBackgroundFetch:
    'This browser has no Background Fetch: it runs only while the page is open.',
  AppQuitsOnClose:
    'The app quits with its last window, and it waits until it opens again.',
  BackgroundSync: 'Background Sync sends it after the page closes.',
  WorkManager: 'WorkManager sends it after the app closes.',
  'Floating window': 'A pill at the top of the screen, over every app.',
  DesktopAppOnly:
    'Only in the desktop app, on Mac, Windows and Linux. Phones have their own: Live Activity and Live Update.',
  ActivityKit: 'In the Dynamic Island and on the Lock Screen.',
  LiveActivitiesOff:
    'Live Activities are off for Hybrid. Turn them on in Settings, under Hybrid.',
  IosAppOnly:
    'Only in the iOS app. Android has Live Update, and the desktop app Desk Island.',
  IosTooOld: 'Live Activities need iOS 16.2 or later.',
  Notification:
    'An ongoing notification Android counts down, promoted to the status bar where it can be.',
  AndroidAppOnly:
    'Only in the Android app. iOS has Live Activity, and the desktop app Desk Island.',
  BrowserLacksBackgroundSync:
    'This browser has no Background Sync: it sends while the page is open.',
  LiveActivity: 'Dynamic Island and Lock Screen Live Activities.',
  AndroidLiveUpdate: 'Android promoted Live Updates.',
  AndroidOngoing: 'Android persistent ongoing notifications.',
  DeskIsland: 'Floating pill over every app + Dock progress bar.',
  InApp: 'Live reactive status stream across browser tabs.',
  ActivitiesTurnedOff:
    'Live Activities are off in Settings; falling back to local notifications.',
  NotificationsDenied:
    'Notifications are off; live status remains visible in-app.',
};

export const said = (variant: string, detail: string): string =>
  SAID[`${variant}.${detail}`] ??
  SAID[detail] ??
  detail.replace(/([a-z])([A-Z])/g, '$1 $2');
