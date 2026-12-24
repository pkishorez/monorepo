import { Locator, Scene } from '@kestack/kabuki/fake';
import { App } from '../index.ts';
import { runningOn } from '../../../../../shared/index.ts';

const scene = Scene.for(App);

const turn = (name: string) => scene.click(Locator.role('switch', { name }));

export const scenes = [
  scene('turns it on on Ada-Mini', {
    steps: [turn('Ada-Mini')],
    expect: (app) =>
      runningOn(app, 'todos')
        .map(({ name }) => name)
        .join() === 'Ada-Mini',
    see: [Locator.role('button', { name: 'Todos on Ada-Mini' })],
    next: [
      scene('turns it off there again', {
        steps: [turn('Ada-MiniRunning')],
        expect: (app) => runningOn(app, 'todos').length === 0,
        see: [
          Locator.text('Stopped. Its data is kept.'),
          Locator.role('button', { name: 'Open' }).disabled(),
        ],
      }),
      scene('turns it on on Ada-MacBook too', {
        steps: [turn('Ada-MacBook')],
        expect: (app) => runningOn(app, 'todos').length === 2,
      }),
    ],
  }),
];
