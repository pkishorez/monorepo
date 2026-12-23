import { Locator, Scene } from '@kestack/kabuki/fake';
import { OpenApp } from '../index.ts';

const scene = Scene.for(OpenApp);

const press = (name: string) => scene.click(Locator.role('button', { name }));

const macbook = { host: '10.0.0.3' };

export const openOnOne = [
  scene('Ada-MacBook drops off the network', {
    about: 'The App stays where it is, and says it lost its Computer.',
    steps: [Scene.control('net', 'Cut', macbook)],
    see: [
      Locator.text('Can’t reach Ada-MacBook. Trying again…'),
      Locator.role('button', { name: 'Add' }),
    ],
    next: [
      scene('Ada-MacBook comes back', {
        steps: [Scene.control('net', 'Restore', macbook)],
        see: [
          Locator.text('Can’t reach Ada-MacBook. Trying again…').absent(),
          Locator.text('Nothing to do'),
        ],
      }),
    ],
  }),
  scene('Todos breaks on Ada-MacBook', {
    about:
      'Todos ends on its own and ends again each time Connect starts it, so it stays crashed.',
    steps: [
      Scene.control('ada-macbook.processes', 'BreakEveryStart', {}),
      Scene.control('ada-macbook.processes', 'Crash', { name: 'todos' }),
    ],
    see: [Locator.text('Todos crashed on Ada-MacBook')],
  }),
  scene('presses its tab again, and turns it off there', {
    steps: [
      press('Todos'),
      press('Choose where it runs'),
      scene.click(Locator.role('switch', { name: 'Ada-MacBookRunning' })),
      press('Todos'),
    ],
    see: [Locator.text('Todos isn’t running anywhere')],
  }),
];

export const chooseOfTwo = [
  scene('picks Ada-Mini', {
    steps: [press('Ada-MiniRunning')],
    expect: ({ state }) =>
      state._tag === 'Shown' && state.computerId.length > 0,
    see: [
      Locator.text('Show Todos from').absent(),
      Locator.text('Nothing to do'),
    ],
  }),
  scene('keeps it where it is', {
    steps: [press('Close')],
    expect: ({ props }) => props?.isChoosing === false,
    see: [Locator.text('Nothing to do')],
  }),
];
