import { Locator, Scene } from '@kestack/kabuki/fake';
import { scenes as actors } from '../children/actor-actors/scenes/index.ts';
import { scenes as consoleScenes } from '../children/actor-console/scenes/index.ts';
import { scenes as fakes } from '../children/actor-fakes/scenes/index.ts';
import { Inspector } from '../index.ts';

const scene = Scene.for(Inspector);

const tab = (name: string) => Locator.role('tab', { name });

export const scenes = [
  scene('shows the app’s Actors', {
    expect: (inspector) => inspector.model.tab === 'actors',
    see: [Locator.role('button', { name: 'Open Note' })],
    next: [scene.child('actors', actors)],
  }),
  scene('switches to the Console', {
    steps: [scene.click(tab('Console'))],
    expect: (inspector) => inspector.model.tab === 'console',
    see: [Locator.role('textbox', { name: 'Code' })],
    next: [scene.child('console', consoleScenes)],
  }),
  scene('switches to the Scenes', {
    steps: [scene.click(tab('Scenes'))],
    expect: (inspector) => inspector.model.tab === 'scenes',
    see: [Locator.role('button', { name: 'Play Opens the notes' })],
    next: [
      scene.child('fakes', fakes),
      scene('switches to the World', {
        steps: [scene.click(tab('World'))],
        expect: (inspector) => inspector.model.tab === 'world',
        see: [Locator.role('button', { name: 'Clock' })],
        next: [
          scene('runs a control of the clock', {
            steps: [
              scene.click(Locator.role('button', { name: 'Clock' })),
              scene.click(Locator.role('button', { name: 'Skip an hour' })),
            ],
            expect: (inspector) =>
              inspector.children.fakes.model.ranOn === 'clock',
          }),
        ],
      }),
    ],
  }),
];
