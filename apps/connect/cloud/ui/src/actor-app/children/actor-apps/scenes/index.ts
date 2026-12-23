import { Locator, Scene } from '@kestack/kabuki/fake';
import { scenes as openAppScenes } from '../children/actor-open-app/scenes/index.ts';
import { Apps, appCards } from '../index.ts';

const scene = Scene.for(Apps);

const todosCard = (apps: Parameters<typeof appCards>[0]) =>
  appCards(apps).find(({ id }) => id === 'todos');

const switchFor = (computer: string) =>
  Locator.role('switch', { name: computer });

export const scenes = [
  scene('turns on Todos on both Computers', {
    steps: [
      scene.click(switchFor('Ada-MacBook')),
      scene.click(switchFor('Ada-Mini')),
    ],
    expect: (apps) =>
      todosCard(apps)?.computers.every(({ enabled }) => enabled) === true,
    see: [Locator.role('button', { name: 'Open' })],
    next: [
      scene('opens Todos', {
        steps: [scene.click(Locator.role('button', { name: 'Open' }))],
        expect: (apps) => apps.model.opened === 'todos',
        see: [
          Locator.role('button', { name: 'Back to Apps' }),
          Locator.text('Nothing to do'),
        ],
        next: [scene.child('openApp', 'todos', openAppScenes)],
      }),
    ],
  }),
  scene('turns on Todos on Ada-Mini', {
    steps: [scene.click(switchFor('Ada-Mini'))],
    see: [Locator.text('Running 0.0.1')],
    next: [
      scene('Cloud publishes Todos 0.0.2', {
        steps: [
          Scene.control('published', 'PublishTodos', { version: '0.0.2' }),
        ],
        expect: (apps) => todosCard(apps)?.update === '0.0.2',
        next: [
          scene('updates Todos', {
            steps: [
              scene.click(Locator.role('button', { name: 'More for Todos' })),
              scene.click(
                Locator.role('menuitem', { name: 'Update to 0.0.2' }),
              ),
            ],
            see: [Locator.text('Running 0.0.2')],
          }),
        ],
      }),
      scene('turns it off again', {
        steps: [scene.click(switchFor('Ada-Mini'))],
        see: [Locator.text('Not running here. Its data is kept.')],
        next: [
          scene('deletes its data on Ada-Mini', {
            steps: [
              scene.click(Locator.text('Computers')),
              scene.click(Locator.role('button', { name: 'Delete data' })),
              scene.click(Locator.role('button', { name: 'Delete' })),
            ],
            see: [Locator.text('Not running here. Its data is kept.').absent()],
          }),
        ],
      }),
    ],
  }),
];
