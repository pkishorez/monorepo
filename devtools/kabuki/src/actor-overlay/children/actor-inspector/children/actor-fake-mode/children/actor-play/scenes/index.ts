import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { Play } from '../index.ts';

const scene = Scene.for(Play);

const button = (name: string) => Locator.role('button', { name });

const FULL = 'the note was never saved';

const breaks = Step.control('session', 'Broke', {
  id: 'opens/writes-one',
  reason: FULL,
});

const saves = Step.control('session', 'Saves', {});

const keeps = Step.click(button('It is kept'));

const goesThere = [
  Step.click(button('Go to')),
  Step.click(Locator.role('menuitem', { name: 'Writes one' })),
];

export const carded = [
  scene('nothing can happen', {
    see: [
      Locator.text(
        'Nothing to play here. Use the app, and what can happen next shows here.',
      ),
    ],
  }),
  scene('the app saves a note, and two Moves are possible', {
    steps: [saves],
    see: [button('It is kept'), button('There is no room')],
    next: [
      scene('plays one, and steps aside', {
        steps: [keeps],
        expect: (play) => play._tag === 'Moving',
        see: [button('Show DevTools, step 1 of 3')],
        next: [
          scene('its last step is taken', {
            steps: [
              Step.control('session', 'Stepped', {}),
              Step.control('session', 'Stepped', {}),
              Step.control('session', 'Stepped', {}),
            ],
            expect: (play) => play._tag === 'Idle',
            see: [button('Show DevTools')],
          }),
          scene('a step cannot be taken, and it comes back to say why', {
            steps: [
              Step.control('session', 'Stuck', { reason: 'no such control' }),
            ],
            see: [
              Locator.text('It is kept stopped. clock: Keep: no such control'),
              button('Hide DevTools'),
            ],
          }),
        ],
      }),
    ],
  }),
  scene('goes to a Scene that stops on the way', {
    steps: [breaks, ...goesThere],
    see: [Locator.text(FULL), button('Hide DevTools')],
  }),
];

export const whole = [
  scene('plays a Move there', {
    steps: [
      saves,
      Step.click(Locator.role('radio', { name: 'Slow' })),
      keeps,
      Step.click(button('Show DevTools, step 1 of 3')),
    ],
    expect: (play) => play.props?.speed === 3,
    see: [Locator.text('Step 1 of 3: clock: Keep')],
    next: [
      scene('stops it', {
        steps: [Step.click(button('Stop'))],
        see: [button('It is kept')],
      }),
    ],
  }),
  scene('plays every Scene, and one fails', {
    steps: [breaks, Step.click(button('Play all'))],
    see: [Locator.text('1 failed, 1 passed'), Locator.text(FULL)],
  }),
  scene('plays every Scene, and all pass', {
    steps: [Step.click(button('Play all'))],
    see: [Locator.text('2 passed')],
  }),
];
