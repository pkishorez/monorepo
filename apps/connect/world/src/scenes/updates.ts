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
} from './shared.ts';

const couldNotOpen = text('Connect couldn’t open');

const broken = text('Connect stopped working');

const reset = button('Reset Connect');

const offered = text('Update available');

export const onUpdates = [
  scene('adds Todos, and it is published again', {
    about: 'Nothing changes until Update is pressed.',
    steps: [...adds('Todos'), cloud.publishesTodos, ...checksForUpdates],
    see: [offered, text('New: Todos. Todos will restart.')],
    next: [
      scene('updates, and only Todos restarts', {
        steps: [press('Update')],
        expect: (_, world) =>
          computerIn(world, 'Ada-MacBook').connectStarts === 1 &&
          computerIn(world, 'Ada-MacBook').runs.includes('todos'),
        see: [offered.absent()],
      }),
      scene('Cloud goes away, and updates', {
        steps: [cloud.goesAway, press('Update')],
        see: [offered, text('Cloud can’t be reached')],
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
      press('Update Notes'),
    ],
    see: [text('Asked to update'), button('Update Notes').absent()],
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
      press('Update'),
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
