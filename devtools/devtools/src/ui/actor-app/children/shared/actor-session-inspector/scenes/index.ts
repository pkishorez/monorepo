import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { SessionInspector } from '../index.js';
import { keptTab, showing } from '../shared/index.js';

const scene = Scene.for(SessionInspector);

const server = (control: string, payload: unknown = {}) =>
  Step.control('devtoolsServer', control, payload);

export const sessionInspectorScenes = (name: string, app: string) => [
  scene('sees its Inspector', {
    expect: (inspector) =>
      showing(inspector) === 'open' &&
      inspector.children.inspector !== undefined,
    next: [
      scene('switches to the Console tab', {
        steps: [Step.click(Locator.role('tab', { name: 'Console' }))],
        expect: (inspector) => keptTab(inspector) === 'console',
      }),
      scene('the app’s connection drops', {
        steps: [server('LoseSession', { name })],
        expect: (inspector) => showing(inspector) === 'reconnecting',
        see: [Locator.text('Reconnecting to the app…')],
        next: [
          scene('the app connects again', {
            steps: [server('BringBackSession', { name })],
            expect: (inspector) => showing(inspector) === 'open',
          }),
          scene('the app is gone', {
            steps: [server('GoneSession', { name })],
            expect: (inspector) => showing(inspector) === 'gone',
            see: [Locator.text(`Gone, waiting for ${name}`)],
            next: [
              scene('the app opens again under its name', {
                steps: [server('OpenSession', { name, app })],
                expect: (inspector) =>
                  showing(inspector) === 'open' &&
                  inspector.children.inspector !== undefined,
              }),
            ],
          }),
        ],
      }),
      scene('DevTools stops answering', {
        steps: [server('StopAnswering')],
        expect: (inspector) => showing(inspector) === 'open',
        see: [Locator.text('Can’t reach DevTools. This is what it said last.')],
      }),
    ],
  }),
];

export const connectingScenes = ({
  name,
  app,
}: {
  readonly name: string;
  readonly app: string;
}) => [
  scene('waits for DevTools', {
    expect: (inspector) => showing(inspector) === 'connecting',
    next: [
      scene('DevTools answers, and the app is open', {
        steps: [server('OpenSession', { name, app }), server('Answer')],
        expect: (inspector) =>
          showing(inspector) === 'open' &&
          inspector.children.inspector !== undefined,
      }),
    ],
  }),
];

export const unreachableScenes = [
  scene('sees DevTools is down', {
    expect: (inspector) => showing(inspector) === 'unreachable',
    see: [Locator.text('Can’t reach DevTools')],
  }),
];
