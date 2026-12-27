import { Locator } from '@kestack/kabuki/fake';
import {
  adds,
  button,
  choose,
  cloud,
  computers,
  device,
  filesIn,
  opensComputer,
  press,
  scene,
  text,
} from './shared.ts';

const video = (line: string) => text(`First video: ${line}`);

const keepsVideo = press('Keep the video from Ada-MacBook');

const keepingFiles = [
  scene('keeps a video', {
    steps: [keepsVideo],
    see: [video('On this device')],
    next: [
      scene('goes offline, and opens it', {
        steps: [device.goesOffline, press('Open the video')],
        see: [
          Locator.role('status').hasText(
            'What http://10.0.0.3/apps/notes/files/videos/first%20one.mp4 serves',
          ),
        ],
      }),
      scene('removes Notes, and its video leaves this device', {
        steps: [
          press('Computers'),
          opensComputer('Ada-MacBook'),
          press('Notes on Ada-MacBook'),
          press('Remove from Ada-MacBook'),
        ],
        expect: (_, world) => filesIn(world) === 0,
        see: [text('Your Apps go here')],
      }),
    ],
  }),
  scene('Ada-MacBook goes offline, and keeps its video', {
    about: 'A file asked for while its Computer is away waits for it.',
    steps: [computers.goOffline('Ada-MacBook'), keepsVideo],
    see: [video('Waiting for its Computer')],
    next: [
      scene('it comes back on a slow network', {
        steps: [device.holdsDownloads, computers.comeBack('Ada-MacBook')],
        see: [video('Downloading 49%')],
        next: [
          scene('Notes crashes there, and the download still finishes', {
            steps: [
              computers.crash('Ada-MacBook', 'notes'),
              device.letsDownloadsGo,
            ],
            see: [video('On this device')],
          }),
        ],
      }),
      scene('it comes back, and this device is full', {
        steps: [device.fillsUp, computers.comeBack('Ada-MacBook')],
        see: [video('Failed: This device can’t keep files')],
        next: [
          scene('makes room, and keeps it again', {
            steps: [device.makesRoom, keepsVideo],
            see: [video('On this device')],
          }),
        ],
      }),
    ],
  }),
  scene('fills the screen', {
    steps: [press('Fill the screen')],
    see: [button('Leave the full screen')],
    next: [
      scene('presses Back on the phone', {
        about: 'Back leaves the full screen first, and not the App.',
        steps: [device.pressesBack],
        see: [
          Locator.role('heading', { name: 'Notes' }),
          button('Fill the screen'),
        ],
      }),
    ],
  }),
];

export const onApps = [
  scene('adds Todos, and opens it', {
    steps: [...adds('Todos'), press('Todos')],
    see: [text('Nothing to do')],
    next: [
      scene('it crashes, and its Computer says so', {
        steps: [
          computers.crash('Ada-MacBook', 'todos'),
          press('Computers'),
          opensComputer('Ada-MacBook'),
        ],
        see: [text('Crashed')],
      }),
      scene('presses its tab again, and stays in it', {
        steps: [press('Todos')],
        see: [text('Nothing to do')],
      }),
      scene('removes it from Ada-MacBook', {
        about: 'It goes at once, and what it kept stays.',
        steps: [
          press('Computers'),
          opensComputer('Ada-MacBook'),
          press('Todos on Ada-MacBook'),
          press('Remove from Ada-MacBook'),
        ],
        see: [text('Todos is removed.'), button('Todos').absent()],
        next: [
          scene('puts it back with Undo', {
            steps: [press('Undo')],
            see: [button('Todos on Ada-MacBook'), button('Todos')],
          }),
          scene('deletes the data it left', {
            steps: [
              press('More'),
              choose('Delete Todos’s data…'),
              press('Delete'),
              press('More'),
            ],
            see: [
              text('Stop this Computer'),
              text('Delete Todos’s data…').absent(),
            ],
          }),
        ],
      }),
    ],
  }),
  scene('adds Notes, and opens it', {
    about: 'Notes tries everything Connect offers an App.',
    steps: [...adds('Notes'), press('Notes')],
    see: [text('Ada-MacBook: here')],
    next: keepingFiles,
  }),
  scene('Cloud goes away, and adds Todos', {
    steps: [cloud.goesAway, ...adds('Todos')],
    see: [text('Your Apps go here')],
  }),
];
