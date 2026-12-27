import {
  adds,
  button,
  checksForUpdates,
  choose,
  cloud,
  computerIn,
  computers,
  opensComputer,
  press,
  scene,
  text,
} from './shared.ts';

const later = 'Todos is removed. Ada-MacBook will get this when it’s back.';

export const onComputers = [
  scene('Cloud goes away, and checks for updates', {
    about:
      'The line under the title says so, and the page keeps what it showed.',
    steps: [cloud.goesAway, ...checksForUpdates],
    see: [text('Cloud can’t be reached'), text('Ada-MacBook')],
  }),
  scene('stops Ada-MacBook', {
    steps: [
      opensComputer('Ada-MacBook'),
      press('More'),
      choose('Stop this Computer'),
    ],
    see: [text('You stopped this Computer. Nothing runs on it.')],
    next: [
      scene('starts it again', {
        steps: [press('Start')],
        see: [text('You stopped this Computer. Nothing runs on it.').absent()],
      }),
      scene('removes it', {
        steps: [press('More'), choose('Remove Ada-MacBook…'), press('Remove')],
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
    see: [text('Ada-MacBook'), text('Ada-Mini')],
    next: [
      scene('runs Notes on both', {
        steps: [
          ...adds('Notes'),
          press('Computers'),
          opensComputer('Ada-Mini'),
          press('Add an App'),
          press('Add Notes'),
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
  scene('adds Todos, and removes it while Ada-MacBook is offline', {
    steps: [
      ...adds('Todos'),
      computers.goOffline('Ada-MacBook'),
      press('Todos on Ada-MacBook'),
      press('Remove from Ada-MacBook'),
    ],
    see: [text(later), button('Undo')],
    next: [
      scene('it comes back, and hears of it', {
        steps: [computers.comeBack('Ada-MacBook')],
        expect: (_, world) =>
          computerIn(world, 'Ada-MacBook').runs.length === 0,
        see: [text('Todos is removed.'), text(later).absent()],
      }),
    ],
  }),
];
