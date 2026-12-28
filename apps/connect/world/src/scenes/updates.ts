import { Locator } from '@kestack/kabuki/fake';
import {
  adds,
  button,
  checksForUpdates,
  cloud,
  computerIn,
  computers,
  device,
  deviceIn,
  press,
  scene,
  text,
  updates,
} from './shared.ts';

const couldNotOpen = text('Connect couldn’t open');

const broken = text('Connect stopped working');

const reset = button('Reset Connect');

const offered = text('Update available');

const upToDate = text('Up to date');

export const onUpdates = [
  scene('opens Notes, which is up to date', {
    about: 'Every App says how it stands, and looks for an update itself.',
    steps: [...adds('Notes'), press('Notes')],
    see: [upToDate, text('Released 5 Jan'), button('Check for updates')],
    next: [
      scene('it is published again, and checks for updates', {
        steps: [cloud.publishesNotes, press('Check for updates')],
        see: [
          offered,
          text('Released just now'),
          text('Restarts: Notes'),
          button('Update'),
        ],
        next: [
          scene('updates it, and it is up to date', {
            steps: [press('Update')],
            see: [offered.absent()],
          }),
        ],
      }),
      scene('Cloud goes away, and checks for updates', {
        about: 'It is never called up to date when nobody could be asked.',
        steps: [cloud.goesAway, press('Check for updates')],
        see: [
          text('Couldn’t check'),
          text('Cloud can’t be reached'),
          upToDate.absent(),
        ],
      }),
      scene('Cloud slows down, and checks for updates', {
        steps: [cloud.slowsDown, press('Check for updates')],
        see: [text('Checking…'), button('Check for updates').disabled()],
      }),
    ],
  }),
  scene('adds Todos, and it is published again', {
    about: 'Nothing changes until Update is pressed, and Connect has none.',
    steps: [...adds('Todos'), cloud.publishesTodos, ...checksForUpdates],
    see: [text('1 Computer connected'), offered.absent()],
    next: [
      scene('updates it, and only Todos restarts', {
        steps: [press('Close'), ...updates('Todos')],
        expect: (_, world) =>
          computerIn(world, 'Ada-MacBook').connectStarts === 1 &&
          computerIn(world, 'Ada-MacBook').runs.includes('todos'),
        see: [offered.absent()],
      }),
      scene('Cloud goes away, and updates it', {
        steps: [press('Close'), cloud.goesAway, ...updates('Todos')],
        see: [offered, text('Cloud can’t be reached')],
      }),
      scene('Connect is published too, and updates only Connect', {
        about: 'Todos stays as it was, with an update of its own.',
        steps: [
          cloud.publishesConnect,
          press('Check for updates'),
          press('Update'),
        ],
        expect: (_, world) => deviceIn(world).reloads === 1,
        see: [text('1 Computer connected')],
        next: [
          scene('opens Todos, which still has its own update', {
            steps: [press('Todos on Ada-MacBook')],
            see: [offered, text('Todos will restart.')],
          }),
        ],
      }),
    ],
  }),
  scene('Notes is published again, and updates from inside it', {
    about: 'Only the App that changed hears of it.',
    steps: [
      ...adds('Notes'),
      cloud.publishesNotes,
      ...checksForUpdates,
      press('Close'),
      press('Notes'),
      press('Update'),
    ],
    expect: (_, world) => deviceIn(world).reloads === 0,
    see: [Locator.role('heading', { name: 'Notes' }), offered.absent()],
  }),
  scene('Connect is published again, and updates', {
    about:
      'The page reloads once it has the new Connect; her MacBook follows once it has it too.',
    steps: [
      cloud.publishesConnect,
      ...checksForUpdates,
      computers.holdDownloads('Ada-MacBook'),
      press('Update'),
    ],
    expect: (_, world) => deviceIn(world).reloads === 1,
    see: [text('Waiting to update')],
    next: [
      scene('her MacBook has it, and starts it', {
        steps: [computers.letDownloadsArrive('Ada-MacBook')],
        expect: (_, world) =>
          computerIn(world, 'Ada-MacBook').connectStarts === 2,
        see: [text('Waiting to update').absent(), text('Ada-MacBook')],
      }),
    ],
  }),
  scene('Connect is published again, and updates on a slow network', {
    about:
      'The page stays as it is, and says it is updating, until it has the new Connect.',
    steps: [
      cloud.publishesConnect,
      ...checksForUpdates,
      device.holdsDownloads,
      press('Update'),
    ],
    expect: (_, world) => deviceIn(world).reloads === 0,
    see: [
      text('Updating…'),
      button('Update').absent(),
      Locator.role('heading', { name: 'Connect' }),
    ],
    next: [
      scene('it arrives, and the page reloads into it', {
        steps: [device.letsDownloadsGo],
        expect: (_, world) => deviceIn(world).reloads === 1,
        see: [
          text('Updating…').absent(),
          offered.absent(),
          text('Ada-MacBook'),
        ],
      }),
    ],
  }),
  scene('a broken Connect is published, and updates', {
    steps: [cloud.publishesBrokenConnect, ...checksForUpdates, press('Update')],
    see: [
      broken,
      reset,
      text('Reset only clears Connect’s own copies on this device.'),
    ],
    next: [
      scene('one that works is published, and resets into it', {
        about: 'Nobody is stuck on a Connect that broke.',
        steps: [cloud.publishesConnect, press('Reset Connect')],
        see: [text('Ada-MacBook'), broken.absent()],
      }),
      scene('Cloud goes away, and resets', {
        about: 'Nothing is deleted before the newest Connect is known.',
        steps: [cloud.goesAway, press('Reset Connect')],
        see: [broken, text('Couldn’t reset: Cloud can’t be reached'), reset],
      }),
      scene('Cloud slows down, and resets', {
        steps: [cloud.slowsDown, press('Reset Connect')],
        see: [text('Resetting Connect…')],
      }),
    ],
  }),
  scene('Connect is published again, and its screens can’t be downloaded', {
    about:
      'Nothing says Connect itself is broken, so there is nothing to reset.',
    steps: [
      cloud.publishesConnect,
      ...checksForUpdates,
      device.breaksDownloads,
      press('Update'),
    ],
    see: [couldNotOpen, button('Try again'), reset.absent()],
  }),
  scene('Notes is published again, and its screens can’t be downloaded', {
    steps: [
      ...adds('Notes'),
      press('Notes'),
      device.breaksDownloads,
      cloud.publishesNotes,
      ...checksForUpdates,
      press('Close'),
      ...updates('Notes'),
      press('Notes'),
    ],
    see: [text('Couldn’t show Notes')],
    next: [
      scene('they can be again, and tries again', {
        steps: [device.mendsDownloads, press('Try again')],
        see: [Locator.role('heading', { name: 'Notes' })],
      }),
    ],
  }),
];
