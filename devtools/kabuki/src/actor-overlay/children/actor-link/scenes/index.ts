import { Locator, Scene } from '@kestack/kabuki/fake';
import { Link } from '../index.ts';

const scene = Scene.for(Link);

const change = Locator.role('button', { name: 'Change URL' });

export const scenes = [
  scene('another tab takes the name over', {
    steps: [Scene.control('session', 'Linked', { status: 'TakenOver' })],
    expect: (link) => link.model.link.status === 'TakenOver',
    see: [Locator.text('Moved to another tab')],
    next: [
      scene('takes it back', {
        steps: [scene.click(Locator.role('button', { name: 'Take back' }))],
        expect: (link) => link.model.link.status === 'Connected',
        see: [Locator.role('status', { name: 'notes' })],
      }),
    ],
  }),
  scene('DevTools is not running', {
    steps: [Scene.control('session', 'Linked', { status: 'Unreachable' })],
    see: [
      Locator.text('DevTools isn’t running at this site’s /__devtools.'),
      Locator.role('button', { name: 'Retry' }),
      change,
    ],
    next: [
      scene('retries at once', {
        steps: [scene.click(Locator.role('button', { name: 'Retry' }))],
        see: [Locator.role('button', { name: 'Retry' })],
      }),
      scene('changes the URL and connects', {
        steps: [
          scene.click(change),
          scene.type(Locator.label('URL'), 'http://127.0.0.1:14401'),
          scene.click(Locator.role('button', { name: 'Save' })),
        ],
        expect: (link) =>
          link.model.link.status === 'Connected' &&
          link.model.link.url === 'http://127.0.0.1:14401',
        see: [Locator.text('http://127.0.0.1:14401'), change],
        next: [
          scene('goes back to the default', {
            steps: [
              scene.click(change),
              scene.click(Locator.role('button', { name: 'Use default' })),
            ],
            expect: (link) => link.model.link.url === '/__devtools',
            see: [Locator.text('this site’s /__devtools')],
          }),
        ],
      }),
    ],
  }),
  scene('DevTools refuses an older page', {
    steps: [
      Scene.control('session', 'Linked', {
        status: 'Refused',
        reason:
          'This page’s DevTools is older than the DevTools server: reload the page, or update @kestack/devtools-kabuki.',
      }),
    ],
    see: [
      Locator.text('DevTools refused this page.'),
      Locator.role('button', { name: 'Retry' }),
      change,
    ],
  }),
];
