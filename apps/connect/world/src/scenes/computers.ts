import {
  cloud,
  computers,
  computerIn,
  press,
  pressText,
  scene,
  text,
  turn,
  button,
} from './shared.ts';

export const onComputers = [
  scene('Cloud goes away, and reloads', {
    about:
      'The line under the title says so, and the page keeps what it showed.',
    steps: [cloud.goesAway, press('Reload')],
    see: [text('Cloud can’t be reached'), text('Ada-MacBook')],
  }),
  scene('stops Ada-MacBook', {
    steps: [pressText('Ada-MacBook'), press('Stop this Computer')],
    see: [text('You stopped this Computer. Nothing runs on it.')],
    next: [
      scene('starts it again', {
        steps: [press('Start')],
        see: [button('Stop this Computer')],
      }),
      scene('removes it', {
        steps: [press('Remove Ada-MacBook…'), press('Remove')],
        see: [text('Your first Computer goes here')],
      }),
    ],
  }),
  scene('runs Connect on her Mini too', {
    steps: [
      computers.signIn('Ada-Mini'),
      press('Connect another Computer'),
      press('I’ve signed in there'),
    ],
    see: [text('2 Computers online'), text('Ada-Mini')],
    next: [
      scene('runs Notes on both', {
        steps: [
          press('Add an App'),
          press('Add Notes'),
          turn('Ada-MacBook'),
          turn('Ada-Mini'),
          press('Notes'),
        ],
        see: [text('Ada-MacBook: here'), text('Ada-Mini: here')],
        next: [
          scene('Ada-MacBook goes offline, and the other one goes on', {
            steps: [
              computers.goOffline('Ada-MacBook'),
              press('Keep the video from Ada-Mini'),
            ],
            see: [
              text('Ada-MacBook: away'),
              text('First video: On this device'),
            ],
            next: [
              scene('it comes back', {
                steps: [computers.comeBack('Ada-MacBook')],
                see: [text('Ada-MacBook: here')],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  scene('adds Todos, and turns it off while Ada-MacBook is offline', {
    steps: [
      press('Add an App'),
      press('Add Todos'),
      computers.goOffline('Ada-MacBook'),
      pressText('Ada-MacBook'),
      turn('Todos'),
    ],
    see: [text('Saved. Ada-MacBook will get this when it’s back.')],
    next: [
      scene('it comes back, and hears of it', {
        steps: [computers.comeBack('Ada-MacBook')],
        expect: (_, world) =>
          computerIn(world, 'Ada-MacBook').runs.length === 0,
        see: [
          text('Saved. Ada-MacBook will get this when it’s back.').absent(),
        ],
      }),
    ],
  }),
];
