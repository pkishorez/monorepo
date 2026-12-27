import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import { OpenApp } from '../index.ts';

const scene = Scene.for(OpenApp);

const press = (name: string) => scene.click(Locator.role('button', { name }));

const cut = (host: string) => Scene.control('net', 'Cut', { host });

const restore = (host: string) => Scene.control('net', 'Restore', { host });

const CLOUD = 'cloud.test';
const MACBOOK = '10.0.0.3';

const OnDevice = Schema.Struct({
  files: Schema.Array(Schema.Struct({ id: Schema.String })),
});

export const filesOnDevice = (world: { readonly [fake: string]: unknown }) =>
  Schema.decodeUnknownSync(OnDevice)(world['downloads']).files.filter(
    ({ id }) => id.includes('/file/'),
  ).length;

const video = (line: string) => Locator.text(`First video: ${line}`);

export const openOnOne = [
  scene('Ada-MacBook drops off the network', {
    about: 'The App stays where it is: its frame needs no Computer.',
    steps: [cut(MACBOOK)],
    expect: ({ state }) => state._tag === 'Shown',
    see: [Locator.text('Can’t reach Ada-MacBook').absent()],
  }),
  scene('presses its tab again, and turns it off there', {
    steps: [
      press('Todos'),
      scene.click(Locator.role('switch', { name: 'Ada-MacBookRunning' })),
      press('Todos'),
    ],
    see: [Locator.text('Todos isn’t running anywhere')],
  }),
];

export const tryOnOne = [
  scene('Ada-MacBook drops off the network, and keeps its video', {
    about: 'A file asked for while its Computer is away waits for it.',
    steps: [cut(MACBOOK), press('Keep the video from Ada-MacBook')],
    see: [Locator.text('Ada-MacBook: away'), video('Waiting for its Computer')],
    next: [
      scene('Ada-MacBook comes back, and the video arrives', {
        steps: [restore(MACBOOK)],
        see: [Locator.text('Ada-MacBook: here'), video('On this device')],
      }),
      scene('downloads slow down, and Ada-MacBook comes back', {
        steps: [
          Scene.control('downloads', 'HoldDownloads', {}),
          restore(MACBOOK),
        ],
        see: [video('Downloading 49%')],
        next: [
          scene('Notes starts again there with another key', {
            about:
              'The download carries on from the new address, since the old key is refused.',
            steps: [
              Scene.control('ada-macbook.processes', 'Crash', {
                name: 'notes',
              }),
              Scene.control('downloads', 'LetDownloadsGo', {}),
            ],
            see: [video('On this device')],
          }),
          scene('Ada-MacBook drops off again', {
            steps: [cut(MACBOOK)],
            see: [video('Waiting for its Computer')],
          }),
        ],
      }),
      scene('this device is full, and Ada-MacBook comes back', {
        steps: [Scene.control('downloads', 'FillDevice', {}), restore(MACBOOK)],
        see: [video('Failed: This device can’t keep files')],
        next: [
          scene('there is room again, and asks for the video again', {
            steps: [
              Scene.control('downloads', 'EmptyDevice', {}),
              press('Keep the video from Ada-MacBook'),
            ],
            see: [video('On this device')],
          }),
        ],
      }),
    ],
  }),
  scene('keeps the video', {
    steps: [press('Keep the video from Ada-MacBook')],
    see: [video('On this device')],
    next: [
      scene('goes offline, and opens the video', {
        steps: [cut(CLOUD), cut(MACBOOK), press('Open the video')],
        see: [
          Locator.role('status').hasText(
            `What http://${MACBOOK}/apps/notes/files/videos/first%20one.mp4 serves`,
          ),
          video('On this device'),
        ],
      }),
      scene('forgets it', {
        steps: [press('Forget the video')],
        expect: (_, world) => filesOnDevice(world) === 0,
        see: [video('On this device').absent()],
      }),
    ],
  }),
  scene('fills the screen', {
    about: 'The tabs go while the App wants the whole screen.',
    steps: [press('Fill the screen')],
    expect: ({ state }) => state._tag === 'Shown' && state.isFullScreen,
    next: [
      scene('leaves the full screen', {
        steps: [press('Leave the full screen')],
        expect: ({ state }) => state._tag === 'Shown' && !state.isFullScreen,
      }),
      scene('presses Back on the phone', {
        about: 'Back leaves the full screen first, and not the App.',
        steps: [Scene.control('back', 'PressBack', {})],
        expect: ({ state }) => state._tag === 'Shown' && !state.isFullScreen,
      }),
    ],
  }),
];

export const tryOnTwo = [
  scene('Ada-MacBook drops off the network', {
    steps: [cut(MACBOOK)],
    see: [Locator.text('Ada-MacBook: away'), Locator.text('Ada-Mini: here')],
    next: [
      scene('keeps the video from Ada-Mini', {
        steps: [press('Keep the video from Ada-Mini')],
        see: [video('On this device')],
      }),
    ],
  }),
];
