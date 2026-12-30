import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { AppInstance } from '../index.js';

const scene = Scene.for(AppInstance);

const button = (name: string) => Locator.role('button', { name });

export const instanceScenes = [
  scene('stops it', {
    steps: [Step.click(button('Stop'))],
    see: [button('Start')],
  }),
  scene('chooses the real Google', {
    steps: [Step.click(Locator.role('radio', { name: 'google' }))],
    see: [Locator.role('heading', { name: 'google needs its secrets' })],
    next: [
      scene('enters its secrets', {
        steps: [
          Step.type(Locator.label('GOOGLE_CLIENT_ID'), 'an id'),
          Step.type(Locator.label('GOOGLE_CLIENT_SECRET'), 'a secret'),
          Step.click(button('Save and start')),
        ],
        see: [Locator.text('Already running in another worktree')],
        next: [
          scene('stops it there and starts it here', {
            steps: [Step.click(button('Stop it there, start it here'))],
            see: [
              Locator.role('link', { name: 'Open auth, Running · google' }),
            ],
          }),
        ],
      }),
    ],
  }),
];
