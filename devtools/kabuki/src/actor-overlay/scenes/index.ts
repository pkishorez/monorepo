import { Locator, Scene } from '@kestack/kabuki/fake';
import { scenes as inspected } from '../children/actor-inspector/scenes/index.ts';
import { scenes as linked } from '../children/actor-link/scenes/index.ts';
import { Overlay } from '../index.ts';

const scene = Scene.for(Overlay);

const CLOSE = Locator.role('button', { name: 'Close DevTools' });

export const scenes = [
  scene.opens('Opens over the notes app', {
    expect: (overlay) => overlay._tag === 'Open',
    see: [CLOSE, Locator.role('status', { name: 'notes' })],
    next: [
      scene('closes it', {
        steps: [scene.click(CLOSE)],
        expect: (overlay) =>
          overlay._tag === 'Closed' && overlay.children.inspector === undefined,
        next: [
          scene('opens it again with three fingers', {
            about:
              'A three-finger swipe up opens DevTools on a phone; no button does, so the Scene sends what the swipe sends.',
            steps: [scene.send({ _tag: 'Opened' })],
            expect: (overlay) => overlay._tag === 'Open',
            see: [CLOSE],
          }),
        ],
      }),
      scene.child('inspector', inspected),
      scene.child('link', linked),
    ],
  }),
  scene.opens('Opens over the notes app while another tab has its name', {
    steps: [Scene.control('session', 'Linked', { status: 'Taken' })],
    see: [Locator.text('notes is open in another tab')],
    next: [
      scene('takes the name over', {
        steps: [scene.click(Locator.role('button', { name: 'Take over' }))],
        see: [Locator.role('status', { name: 'notes' })],
      }),
      scene('uses a new name', {
        steps: [
          scene.click(Locator.role('button', { name: 'Use a new name' })),
        ],
        see: [Locator.role('status', { name: 'quiet-otter' })],
      }),
    ],
  }),
];
