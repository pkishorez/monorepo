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
  scene('starts a story, and is asked what happens next', {
    steps: [taps('Opens the notes')],
    see: [text('What happens next?'), button('Writes a note')],
    next: [
      scene('goes on, and may do only what fits there', {
        steps: [taps('Writes a note')],
        see: [button('Saves it'), button('Throws it away')],
        next: [
          scene('goes back to a step to take another way', {
            steps: [
              taps('Saves it'),
              taps('Writes a note'),
              taps('Go on from here'),
            ],
            expect: ({ model }) => model.story.length === 2,
            see: [button('Throws it away')],
          }),
          scene('starts over', {
            steps: [taps('Start over')],
            see: [text('How does it start?')],
          }),
        ],
      }),
    ],
  }),
  scene('opens a ready story, and sees all of it before it plays', {
    steps: [taps('Keeps a note')],
    see: [button('Saves it'), text('Meanwhile: a draft')],
    next: [
      scene('plays it, and steps aside', {
        steps: [taps('Play')],
        expect: ({ _tag }) => _tag === 'Playing',
        see: [button('Show DevTools, step 1 of 3')],
        next: [
          scene('shows the step it is at, and pauses there', {
            steps: [stepped, taps('Show DevTools, step 2 of 3'), taps('Pause')],
            see: [text('Stays 2 s'), button('Go on')],
          }),
          scene('plays to its end', {
            steps: [stepped, stepped, stepped, taps('Show DevTools')],
            see: [text('Played to the end, 3 s in the app')],
          }),
        ],
      }),
      scene('stops on the way, and comes back to say why', {
        steps: [breaks, taps('Play'), stepped, stepped, stepped],
        see: [text(FULL), text('It stopped on the way')],
      }),
    ],
  }),
  scene('checks every story, and all pass', {
    steps: [taps('Check all')],
    see: [text('2 passed')],
  }),
  scene('checks a group, and one fails', {
    steps: [breaks, taps('Check all of Notes')],
    see: [text('1 failed, 1 passed'), text(FULL)],
  }),
];
