import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { scenes as actors } from '../children/actor-actors/scenes/index.ts';
import { scenes as consoleScenes } from '../children/actor-console/scenes/index.ts';
import {
  carded,
  fakes,
  storied as stories,
  whole,
} from '../children/actor-fake-mode/scenes/index.ts';
import { Inspector } from '../index.ts';

const scene = Scene.for(Inspector);

const button = (name: string) => Locator.role('button', { name });

const tab = (name: string) => Locator.role('tab', { name });

const shows = (name: string) => Step.click(tab(name));

export const storied = [
  scene('shows its stories on the card', {
    next: [scene.child('fakeMode', stories)],
  }),
];

export const scenes = [
  scene('shows the card of an app on fakes', {
    expect: (inspector) => inspector.model.tab === 'play',
    see: [button('Go to')],
    next: [scene.child('fakeMode', carded)],
  }),
  scene('opens all of DevTools', {
    steps: [Step.click(button('All of DevTools'))],
    see: [tab('Play'), button('Play all')],
    next: [
      scene.child('fakeMode', whole),
      scene('makes it small again', {
        steps: [Step.click(button('Make it small'))],
        see: [button('All of DevTools'), tab('Play').absent()],
      }),
      scene('switches to the Fakes', {
        steps: [shows('Fakes')],
        expect: (inspector) => inspector.model.tab === 'fakes',
        see: [button('Clock')],
        next: [scene.child('fakeMode', fakes)],
      }),
      scene('switches to the Actors', {
        steps: [shows('Actors')],
        expect: (inspector) => inspector.model.tab === 'actors',
        see: [button('Open Note')],
        next: [scene.child('actors', actors)],
      }),
      scene('switches to the Console', {
        steps: [shows('Console')],
        expect: (inspector) => inspector.model.tab === 'console',
        see: [Locator.role('textbox', { name: 'Code' })],
        next: [scene.child('console', consoleScenes)],
      }),
    ],
  }),
];
