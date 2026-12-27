import { Locator } from '@kestack/kabuki/fake';
import {
  button,
  cloud,
  computerIn,
  computers,
  device,
  deviceIn,
  press,
  scene,
  text,
} from './shared.ts';

const broken = text('Connect couldn’t open');

const offered = text('Update available');

export const onUpdates = [
  scene('adds Todos, and it is published again', {
    about: 'Nothing changes until Update is pressed.',
    steps: [
      press('Add an App'),
      press('Add Todos'),
      cloud.publishesTodos,
      press('Reload'),
    ],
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
  scene('Connect is published again, and updates', {
    about:
      'The page reloads once it has the new Connect; her MacBook follows once it has it too.',
    steps: [
      cloud.publishesConnect,
      press('Reload'),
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
      press('Reload'),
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
    steps: [cloud.publishesBrokenConnect, press('Reload'), press('Update')],
    see: [broken, button('Try again')],
    next: [
      scene('one that works is published, and updates out of it', {
        about: 'Nobody is stuck on a Connect that cannot open.',
        steps: [
          cloud.publishesConnect,
          press('Try again'),
          press('Update Connect'),
        ],
        see: [text('Ada-MacBook'), broken.absent()],
      }),
    ],
  }),
  scene('Notes is published again, and its screens can’t be downloaded', {
    steps: [
      press('Add an App'),
      press('Add Notes'),
      press('Notes'),
      device.breaksDownloads,
      cloud.publishesNotes,
      press('Computers'),
      press('Reload'),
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
