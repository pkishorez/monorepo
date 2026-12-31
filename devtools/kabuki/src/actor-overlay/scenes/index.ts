import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import {
  scenes as inspected,
  storied,
} from '../children/actor-inspector/scenes/index.ts';
import { scenes as linked } from '../children/actor-link/scenes/index.ts';
import { Overlay } from '../index.ts';

const scene = Scene.for(Overlay);

const button = (name: string) => Locator.role('button', { name });

const CLOSE = button('Close DevTools');

const GO_TO = button('Go to');

const showsAll = Step.click(button('All of DevTools'));

export const scenes = [
  scene.opens('Opens over the notes app', {
    expect: (overlay) => overlay._tag === 'Open',
    see: [GO_TO, CLOSE.absent()],
    next: [
      scene('closes it', {
        steps: [Step.click(button('Hide DevTools'))],
        expect: (overlay) => overlay._tag === 'Closed',
        next: [
          scene('opens it again with its button', {
            steps: [Step.click(button('Show DevTools'))],
            expect: (overlay) => overlay._tag === 'Open',
            see: [GO_TO],
          }),
        ],
      }),
      scene.child('inspector', inspected),
      scene('opens all of it', {
        steps: [showsAll],
        see: [CLOSE, Locator.role('status', { name: 'notes' })],
        next: [scene.child('link', linked)],
      }),
    ],
  }),
  scene.opens('Opens over the notes app, which has stories', {
    steps: [Step.control('session', 'HasFlows', {})],
    see: [Locator.text('How does it start?'), GO_TO.absent()],
    next: [scene.child('inspector', storied)],
  }),
  scene.opens('Opens over the notes app while another tab has its name', {
    steps: [Step.control('session', 'Linked', { status: 'Taken' })],
    see: [GO_TO],
    next: [
      scene('opens all of it, and reads so', {
        steps: [showsAll],
        see: [Locator.text('notes is open in another tab')],
        next: [
          scene('takes the name over', {
            steps: [Step.click(button('Take over'))],
            see: [Locator.role('status', { name: 'notes' })],
          }),
          scene('uses a new name', {
            steps: [Step.click(button('Use a new name'))],
            see: [Locator.role('status', { name: 'quiet-otter' })],
          }),
        ],
      }),
    ],
  }),
];
