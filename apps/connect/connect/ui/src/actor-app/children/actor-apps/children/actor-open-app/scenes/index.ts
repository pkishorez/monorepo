import { Locator, Scene } from '@kestack/kabuki/fake';
import { OpenApp, waitingLine } from '../index.ts';

const scene = Scene.for(OpenApp);

export const scenes = [
  scene('Todos breaks on Ada-MacBook', {
    about:
      'Todos ends on its own and ends again each time Connect starts it, so it stays crashed.',
    steps: [
      Scene.control('ada-macbook.processes', 'BreakEveryStart', {}),
      Scene.control('ada-macbook.processes', 'Crash', { name: 'todos' }),
    ],
    expect: ({ model, props, data }) =>
      props !== undefined &&
      waitingLine({ model, props, data })?.startsWith(
        'Todos crashed on Ada-MacBook: ',
      ) === true,
  }),
  scene('switches to Ada-Mini', {
    steps: [scene.click(Locator.role('radio', { name: 'Ada-Mini' }))],
    expect: ({ model, props }) =>
      props?.computers.find(({ computerId }) => computerId === model.computerId)
        ?.name === 'Ada-Mini',
    see: [Locator.text('Nothing to do')],
  }),
];
