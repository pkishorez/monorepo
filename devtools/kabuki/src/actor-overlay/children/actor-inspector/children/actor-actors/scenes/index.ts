import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { Actors } from '../index.ts';

const scene = Scene.for(Actors);

const OPEN_NOTE = Locator.role('button', { name: 'Open Note' });

export const scenes = [
  scene('opens the Note', {
    steps: [Step.click(OPEN_NOTE)],
    expect: (actors) => actors.model.at === 'Notes/note',
    see: [Locator.role('heading', { name: 'Note' })],
    next: [
      scene('goes back to the tree', {
        steps: [
          Step.click(Locator.role('button', { name: 'Back to the Actors' })),
        ],
        expect: (actors) => actors.model.at === null,
        see: [OPEN_NOTE],
      }),
    ],
  }),
  scene('picks the Note on the page', {
    about:
      'Pick waits for a tap on the page; the fake page answers at once with the Note.',
    steps: [Step.click(Locator.role('button', { name: 'Pick' }))],
    expect: (actors) =>
      actors._tag === 'Browsing' && actors.model.at === 'Notes/note',
  }),
  scene('shows the Note on the page', {
    steps: [
      Step.click(Locator.role('button', { name: 'Show Note on the page' })),
    ],
    expect: (actors) => actors.model.marked === 'Notes/note',
    see: [Locator.role('button', { name: 'Clear the box around Note' })],
  }),
];
