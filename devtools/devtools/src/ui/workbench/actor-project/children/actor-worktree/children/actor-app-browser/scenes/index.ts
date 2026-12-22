import { Locator, Scene } from '@kestack/kabuki/fake';
import { AppBrowser } from '../index.js';

const scene = Scene.for(AppBrowser);

const button = (name: string) => Locator.role('button', { name });

export const browserScenes = [
  scene('goes back in the browser', {
    steps: [scene.click(button('Back, in the browser'))],
    see: [Locator.role('link', { name: 'Open in Chrome' })],
    next: [
      scene('goes back twice and reloads before DevTools answers', {
        steps: [
          Scene.control('workbenchServer', 'HoldAnswers', {}),
          scene.click(button('Back, in the browser')),
          scene.click(button('Back, in the browser')),
          scene.click(button('Reload the page')),
        ],
        expect: ({ state, model }) =>
          state._tag === 'Passing' &&
          model.waiting.map(({ _tag }) => _tag).join() === 'WentBack,Reloaded',
        next: [
          scene('DevTools answers, and all of it is done', {
            steps: [Scene.control('workbenchServer', 'Answer', {})],
            expect: ({ state, model }) =>
              state._tag === 'Idle' && model.waiting.length === 0,
          }),
        ],
      }),
    ],
  }),
  scene('its app connects, and its Kabuki Session is inspected', {
    steps: [
      Scene.control('devtoolsServer', 'OpenSession', {
        name: 'browser-1.connect-ui.feat-workbench.monorepo',
        app: 'connect',
      }),
      scene.click(Locator.role('link', { name: 'Inspect' })),
    ],
    see: [
      Locator.role('heading', { name: 'Kabuki Session' }),
      Locator.role('tab', { name: 'Console' }),
    ],
  }),
  scene('Chrome closes by itself', {
    steps: [
      Scene.control('workbenchServer', 'CrashBrowser', {
        id: 'browser-1.connect-ui.feat-workbench.monorepo',
      }),
    ],
    see: [Locator.text('Chrome closed by itself.')],
  }),
];
