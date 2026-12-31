import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { Flows } from '../index.ts';

const scene = Scene.for(Flows);

const { role, text } = Locator;
const button = (name: string) => role('button', { name });

const taps = (name: string) => Step.click(button(name));

const stepped = Step.control('session', 'Stepped', {});

const FULL = 'there is no room';

const breaks = Step.control('session', 'Broke', {
  id: 'writing/saves',
  reason: FULL,
});

export const scenes = [
  scene('begins a new flow with how the app opens', {
    steps: [taps('New flow')],
    see: [button('Opens the notes')],
    next: [
      scene('adds a step, and may add only what fits there', {
        steps: [taps('Opens the notes'), taps('Writes a note')],
        see: [button('Saves it'), button('Throws it away')],
        next: [
          scene('goes back to the flows', {
            steps: [taps('Back to the flows')],
            see: [button('New flow')],
          }),
        ],
      }),
    ],
  }),
  scene('opens a flow, and sees all of it before it plays', {
    steps: [taps('Keeps a note')],
    see: [button('Saves it'), text('The disk is slow')],
    next: [
      scene('plays it, with only the step it is at', {
        steps: [taps('Play'), stepped],
        see: [text('2 of 3'), text('Writes a note')],
        next: [
          scene('pauses there, and goes back a step', {
            steps: [taps('Pause'), taps('All steps'), taps('Step back')],
            see: [text('1 of 3'), button('Resume')],
          }),
          scene('goes ahead to a step, and plays to the end', {
            steps: [taps('Go to step 3'), stepped],
            see: [text('Passed · 3 s'), button('Again')],
            next: [
              scene('goes back to one from the end', {
                steps: [taps('Go to step 2')],
                see: [text('2 of 3')],
              }),
              scene('goes back to all its steps', {
                steps: [taps('All steps'), taps('Back to the steps')],
                see: [button('Play'), text('The disk is slow')],
              }),
            ],
          }),
        ],
      }),
      scene('stops on the way, and comes back to say why', {
        steps: [breaks, taps('Play'), stepped, stepped, stepped],
        see: [text(FULL), text('Failed')],
      }),
    ],
  }),
  scene('runs every flow, and all pass', {
    steps: [taps('Run all')],
    see: [text('2 passed')],
  }),
  scene('runs a group, and one fails', {
    steps: [breaks, taps('Run Notes')],
    see: [text('1 failed, 1 passed'), text(FULL)],
  }),
];
