import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { AppBrowser } from '../index.js';

const scene = Scene.for(AppBrowser);

const button = (name: string) => Locator.role('button', { name });

export const browserScenes = [
  scene('goes back in the browser', {
    steps: [Step.click(button('Back, in the browser'))],
    see: [Locator.role('link', { name: 'Open in Chrome' })],
    next: [
      scene('goes back twice and reloads before DevTools answers', {
        steps: [
          Step.control('workbenchServer', 'HoldAnswers', {}),
          Step.click(button('Back, in the browser')),
          Step.click(button('Back, in the browser')),
          Step.click(button('Reload the page')),
        ],
        expect: ({ state, model }) =>
          state._tag === 'Passing' &&
          model.waiting.map(({ _tag }) => _tag).join() === 'WentBack,Reloaded',
        next: [
          scene('DevTools answers, and all of it is done', {
            steps: [Step.control('workbenchServer', 'Answer', {})],
            expect: ({ state, model }) =>
              state._tag === 'Idle' && model.waiting.length === 0,
          }),
        ],
      }),
    ],
  }),
  scene('watches it full screen', {
    steps: [Step.click(button('Full screen'))],
    see: [
      Locator.role('dialog', { name: 'Browser 1 · connect-ui' }),
      Locator.role('application'),
    ],
  }),
  scene('its app connects, and its Kabuki Session is inspected', {
    steps: [
      Step.control('devtoolsServer', 'OpenSession', {
        name: 'browser-1.connect-ui.feat-workbench.monorepo',
        app: 'connect',
      }),
      Step.click(Locator.role('link', { name: 'Inspect' })),
    ],
    see: [
      Locator.role('heading', { name: 'Kabuki Session' }),
      Locator.role('tab', { name: 'Console' }),
    ],
  }),
  scene('Chrome closes by itself', {
    steps: [
      Step.control('workbenchServer', 'CrashBrowser', {
        id: 'browser-1.connect-ui.feat-workbench.monorepo',
      }),
    ],
    see: [Locator.text('Chrome closed by itself.')],
  }),
];
