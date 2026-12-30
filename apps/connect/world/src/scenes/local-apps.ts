import { Locator } from '@kestack/kabuki/fake';
import { button, computers, press, scene, text } from './shared/index.ts';

const ADA = 'Ada-MacBook';

const choosesFolder = (name: string) =>
  scene.click(Locator.role('option', { name }));

const looksForHabits = [
  press(`Add an App to ${ADA}`),
  press('From a folder'),
  choosesFolder('local-apps'),
];

const addsHabits = [
  ...looksForHabits,
  choosesFolder('Habits, habits'),
  press('Add and build'),
];

const reloads = [press('See its builds'), press('Reload')];

const FIRST = text('Screens 9106ab24');
const SECOND = text('Screens 8508c7dd');

const whileItRuns = [
  scene('changes its code, and reloads it', {
    steps: [computers.changeCode(ADA), ...reloads],
    see: [SECOND],
  }),
  scene('reloads it, and the build is slow', {
    about: 'What runs goes on until the new build is done.',
    steps: [computers.changeCode(ADA), computers.holdBuilds(ADA), ...reloads],
    see: [text('Building…'), button('Stop'), FIRST],
    next: [
      scene('stops the build', {
        steps: [press('Stop')],
        see: [button('Reload'), FIRST],
      }),
      scene('the build ends', {
        steps: [computers.letBuildsEnd(ADA)],
        see: [SECOND],
      }),
    ],
  }),
  scene('reloads it with a mistake in its code', {
    about: 'The last build that worked goes on, and the title says why.',
    steps: [computers.breakBuilds(ADA), ...reloads],
    see: [
      text('pnpm run build failed (1). The last good build is still in use.'),
      button('Copy error'),
      FIRST,
    ],
    next: [
      scene('mends it, and reloads again', {
        steps: [
          computers.fixBuilds(ADA),
          computers.changeCode(ADA),
          press('Reload'),
        ],
        see: [SECOND],
      }),
    ],
  }),
];

export const onLocalApps = [
  scene('looks for an App in a folder', {
    about: 'An App that can’t be built yet says what it misses.',
    steps: looksForHabits,
    see: [text('Habits'), text('Run pnpm install in it first')],
    next: [
      scene('picks Habits, and sees how it builds', {
        steps: [choosesFolder('Habits, habits')],
        see: [text('pnpm run build'), button('Add and build')],
      }),
    ],
  }),
  scene('adds Habits from its folder', {
    steps: addsHabits,
    see: [button(`Habits on ${ADA}`), text('Local')],
    next: [
      scene('opens it', {
        steps: [press('Habits')],
        see: [FIRST, text(`Local · ${ADA}`)],
        next: whileItRuns,
      }),
      scene('removes it, and puts it back with Undo', {
        steps: [
          press(`Habits on ${ADA}`),
          press(`Remove from ${ADA}`),
          press('Undo'),
        ],
        see: [button(`Habits on ${ADA}`), text('Local')],
        next: [
          scene('looks for it again, and sees that it is there', {
            steps: looksForHabits,
            see: [text('Already added')],
          }),
        ],
      }),
      scene('its Computer goes offline, and opens it', {
        steps: [computers.goOffline(ADA), press('Habits')],
        see: [text('Habits')],
      }),
    ],
  }),
  scene('adds Habits with a mistake in its code', {
    steps: [computers.breakBuilds(ADA), ...addsHabits],
    see: [text('Build failed')],
    next: [
      scene('opens it, and reads why', {
        steps: [press('Habits')],
        see: [
          text('pnpm run build failed (1). Fix it, then reload.'),
          button('Reload'),
        ],
        next: [
          scene('mends it, and reloads', {
            steps: [computers.fixBuilds(ADA), press('Reload')],
            see: [FIRST],
          }),
        ],
      }),
    ],
  }),
];
