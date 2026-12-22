import { Locator, Scene } from '@kestack/kabuki/fake';
import { AppInstance } from '../index.js';

const scene = Scene.for(AppInstance);

const button = (name: string) => Locator.role('button', { name });

export const instanceScenes = [
  scene('stops it', {
    steps: [scene.click(button('Stop'))],
    see: [button('Start')],
  }),
  scene('chooses the real Google', {
    steps: [scene.click(Locator.role('radio', { name: 'google' }))],
    see: [Locator.role('heading', { name: 'google needs its secrets' })],
    next: [
      scene('enters its secrets', {
        steps: [
          scene.type(Locator.label('GOOGLE_CLIENT_ID'), 'an id'),
          scene.type(Locator.label('GOOGLE_CLIENT_SECRET'), 'a secret'),
          scene.click(button('Save and start')),
        ],
        see: [Locator.text('Already running in another worktree')],
        next: [
          scene('stops it there and starts it here', {
            steps: [scene.click(button('Stop it there, start it here'))],
            see: [
              Locator.role('link', { name: 'Open auth, Running · google' }),
            ],
          }),
        ],
      }),
    ],
  }),
];
