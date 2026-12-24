import { Locator, Scene } from '@kestack/kabuki/fake';
import type { KeptFile } from '@kestack/connect-sdk/ui';
import { Library } from '../index.ts';

const scene = Scene.for(Library);

const MACBOOK = { computerId: 'ada-macbook' };
const MINI = { computerId: 'ada-mini' };

const button = (name: string) => Locator.role('button', { name });

const heading = (name: string) => Locator.role('heading', { name });

const link = Locator.role('textbox', { name: 'YouTube link' });

const choose = (computerId: 'ada-macbook' | 'ada-mini') =>
  scene.send({ _tag: 'PlacePicked', computerId });

const submit = button('Add video');

const added = [
  scene.click(button('Add a video')),
  scene.type(link, 'https://youtu.be/jNQXAC9IVRw'),
  choose('ada-mini'),
  scene.click(submit),
];

const row = Locator.text('Keeping bees');

const opened = [scene.click(row)];

const noVideos = Locator.text('No videos yet');

const keptPaths = (
  data:
    | { readonly files?: { readonly value: ReadonlyArray<KeptFile> | null } }
    | undefined,
) =>
  (data?.files?.value ?? []).map(
    ({ path, status }) => `${path.split('/').at(-1)} ${status._tag}`,
  );

export const scenes = [
  scene.opens('Opens the Library on two Computers', {
    see: [noVideos, button('Library'), Locator.text('All Computers')],
    next: [
      scene('opens the dialog', {
        steps: [scene.click(button('Add a video'))],
        expect: ({ _tag }) => _tag === 'Adding',
        see: [link, Locator.text('Ada-MacBook')],
        next: [
          scene('adds to a Computer that just went away', {
            about: 'What was written is still there, with why.',
            steps: [
              Scene.control('connect', 'GoAway', MINI),
              scene.type(link, 'https://youtu.be/jNQXAC9IVRw'),
              scene.send({
                _tag: 'AddConfirmed',
                ...MINI,
                settings: { shorten: 'Light', summary: true },
              }),
            ],
            expect: ({ state }) =>
              state._tag === 'Adding' && state.problem !== null,
            see: [link.hasValue('https://youtu.be/jNQXAC9IVRw')],
            next: [
              scene('the other one goes away too', {
                steps: [Scene.control('connect', 'GoAway', MACBOOK)],
                see: [Locator.text('No Computer can be reached to keep it.')],
              }),
            ],
          }),
          scene('adds what is not a YouTube link', {
            about: 'The first Computer that can be reached is picked already.',
            steps: [scene.type(link, 'bees'), scene.click(submit)],
            expect: ({ _tag }) => _tag === 'Adding',
            see: [
              Locator.text(
                'That isn’t a link to a YouTube video. Copy it from the video’s Share button.',
              ),
            ],
            next: [
              scene('corrects it', {
                steps: [
                  scene.type(link, 'https://youtu.be/jNQXAC9IVRw'),
                  scene.click(submit),
                ],
                see: [row, Locator.text('Ada-MacBook')],
              }),
            ],
          }),
          scene('closes it', {
            steps: [scene.click(button('Close'))],
            expect: ({ _tag }) => _tag === 'Listing',
            next: [
              scene('opens it again, and presses Back on the phone', {
                steps: [
                  scene.click(button('Add a video')),
                  Scene.control('connect', 'PressBack', {}),
                ],
                expect: ({ _tag }) => _tag === 'Listing',
              }),
            ],
          }),
        ],
      }),
      scene('adds a video to Ada-Mini', {
        steps: added,
        see: [row, Locator.text('The Bee Channel'), Locator.text('Ada-Mini')],
        next: [
          scene('opens it', {
            steps: opened,
            see: [
              heading('Keeping bees'),
              heading('Summary'),
              Locator.text('What you need to keep bees.'),
              Locator.text('You need a hive'),
              button('Back to the Library'),
            ],
            next: [
              scene('reads the transcript', {
                steps: [scene.click(button('Transcript'))],
                see: [heading('Transcript'), button('Back to the video')],
                next: [
                  scene('presses Back on the phone', {
                    about: 'Back closes one screen at a time.',
                    steps: [Scene.control('connect', 'PressBack', {})],
                    see: [
                      heading('Transcript').absent(),
                      button('Back to the Library'),
                    ],
                    next: [
                      scene('presses Back again', {
                        steps: [Scene.control('connect', 'PressBack', {})],
                        see: [row, button('Back to the Library').absent()],
                      }),
                    ],
                  }),
                ],
              }),
              scene('sees what was cut', {
                steps: [scene.click(Locator.text('What was cut'))],
                see: [
                  heading('What was cut'),
                  Locator.text('Ad'),
                  Locator.text('An advert for the Honey Store'),
                ],
              }),
              scene('keeps it on this device', {
                steps: [
                  Scene.control('connect', 'HoldFiles', {}),
                  scene.click(button('Keep on this device, 1 MB')),
                ],
                see: [button('Stop keeping it on this device')],
                next: [
                  scene('it is there', {
                    steps: [Scene.control('connect', 'LetFilesGo', {})],
                    see: [button('Remove from this device')],
                    next: [
                      scene('Ada-Mini goes away, and it still plays', {
                        steps: [Scene.control('connect', 'GoAway', MINI)],
                        see: [
                          Locator.text(
                            'Ada-Mini can’t be reached. Nothing can be changed until it is back.',
                          ),
                          Locator.text('You need a hive'),
                          button('More').disabled(),
                          Locator.text(
                            'This video isn’t on this device.',
                          ).absent(),
                        ],
                      }),
                      scene('deletes it, and its file leaves this device', {
                        steps: [
                          scene.click(button('More')),
                          scene.click(Locator.text('Delete')),
                          scene.click(button('Delete')),
                        ],
                        expect: ({ data }) => data?.files?.value?.length === 0,
                        see: [noVideos],
                      }),
                      scene(
                        'is shortened more, and the new one is on its way',
                        {
                          about:
                            'The old file stays on this device until the new one is there.',
                          steps: [
                            Scene.control('connect', 'HoldFiles', {}),
                            scene.click(button('More')),
                            scene.click(Locator.text('Change settings')),
                            scene.click(Locator.text('Normal')),
                            scene.click(Locator.text('A lot')),
                            scene.click(button('Save')),
                          ],
                          expect: ({ data }) =>
                            keptPaths(data).join() ===
                            'short-Normal.mp4 Kept,short-Heavy.mp4 Downloading',
                          next: [
                            scene('the new one arrives', {
                              steps: [
                                Scene.control('connect', 'LetFilesGo', {}),
                              ],
                              expect: ({ data }) =>
                                keptPaths(data).join() ===
                                'short-Heavy.mp4 Kept',
                              next: [
                                scene('is not shortened any more', {
                                  about:
                                    'The original is never fetched in place of the short.',
                                  steps: [
                                    scene.click(button('More')),
                                    scene.click(
                                      Locator.text('Change settings'),
                                    ),
                                    scene.click(Locator.text('A lot')),
                                    scene.click(Locator.text('Not at all')),
                                    scene.click(button('Save')),
                                  ],
                                  expect: ({ data }) =>
                                    data?.files?.value?.length === 0,
                                  see: [button('Keep on this device, 1 MB')],
                                }),
                                scene('removes it', {
                                  steps: [
                                    scene.click(
                                      button('Remove from this device'),
                                    ),
                                  ],
                                  see: [button('Keep on this device, 1 MB')],
                                }),
                              ],
                            }),
                          ],
                        },
                      ),
                    ],
                  }),
                ],
              }),
            ],
          }),
          scene('opens its settings', {
            steps: [
              ...opened,
              scene.click(button('More')),
              scene.click(Locator.text('Change settings')),
            ],
            see: [heading('Change settings')],
            next: [
              scene('presses Back on the phone', {
                about: 'Back closes the question, not the video under it.',
                steps: [Scene.control('connect', 'PressBack', {})],
                see: [
                  heading('Change settings').absent(),
                  button('Back to the Library'),
                ],
              }),
              scene('leaves them', {
                steps: [scene.click(button('Cancel'))],
                see: [heading('Keeping bees')],
              }),
              scene('goes back, and deletes it', {
                steps: [
                  scene.click(button('Cancel')),
                  scene.click(button('More')),
                  scene.click(Locator.text('Delete')),
                  scene.click(button('Delete')),
                ],
                see: [noVideos],
              }),
            ],
          }),
          scene('Ada-Mini goes away', {
            steps: [Scene.control('connect', 'GoAway', MINI)],
            see: [row, Locator.text('Can’t reach Ada-Mini')],
            next: [
              scene('opens it for the first time', {
                steps: opened,
                see: [Locator.text('This video isn’t on this device.')],
              }),
              scene('Ada-MacBook goes away too', {
                steps: [Scene.control('connect', 'GoAway', MACBOOK)],
                see: [row, button('Add').disabled()],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens the Library while downloads are slow', {
    steps: [Scene.control('youtube', 'Hold', { call: 'download' })],
    see: [noVideos],
    next: [
      scene('adds a video', {
        steps: added,
        see: [Locator.text('Downloading 50%')],
        next: [
          scene('the download breaks', {
            steps: [
              Scene.control('youtube', 'Break', { why: 'It is private' }),
              Scene.control('youtube', 'LetGo', {}),
            ],
            see: [Locator.text('Couldn’t download it')],
            next: [
              scene('asks to delete it from the list', {
                steps: [
                  scene.send({
                    _tag: 'DeleteOpened',
                    ...MINI,
                    videoId: 'not-there',
                  }),
                ],
                see: [heading('Delete this video?')],
                next: [
                  scene('presses Back on the phone', {
                    steps: [Scene.control('connect', 'PressBack', {})],
                    expect: ({ _tag }) => _tag === 'Listing',
                  }),
                ],
              }),
              scene('opens it', {
                steps: opened,
                see: [Locator.text('It is private'), button('Try again')],
                next: [
                  scene('tries again once it works', {
                    steps: [
                      Scene.control('youtube', 'Mend', {}),
                      scene.click(button('Try again')),
                    ],
                    see: [heading('Summary'), button('Try again').absent()],
                  }),
                ],
              }),
            ],
          }),
          scene('opens it before it is there', {
            steps: opened,
            see: [heading('Keeping bees'), Locator.text('Downloading 50%')],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens the Library with yt-dlp missing', {
    steps: [
      Scene.control('programs', 'SetTool', {
        tool: 'yt-dlp',
        now: 'Missing',
      }),
      Scene.control('youtube', 'LoseTool', {
        tool: 'yt-dlp',
        state: 'Missing',
      }),
    ],
    see: [noVideos],
    next: [
      scene('adds a video', {
        steps: added,
        see: [
          heading('Ada-Mini needs yt-dlp'),
          Locator.text('Waiting for yt-dlp'),
        ],
        next: [
          scene('it is installed, and checked again', {
            steps: [
              Scene.control('youtube', 'Mend', {}),
              Scene.control('programs', 'SetTool', {
                tool: 'yt-dlp',
                now: 'Ready',
              }),
              scene.click(button('Check again')),
            ],
            see: [row, heading('Ada-Mini needs yt-dlp').absent()],
          }),
          scene('it is checked again, slowly', {
            about: 'The notice stays where it is while the Computer looks.',
            steps: [
              Scene.control('programs', 'HoldChecks', {}),
              scene.click(button('Check again')),
            ],
            see: [
              heading('Ada-Mini needs yt-dlp'),
              button('Checking…').disabled(),
            ],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens the Library with no Computer reachable', {
    steps: [
      Scene.control('connect', 'GoAway', MACBOOK),
      Scene.control('connect', 'GoAway', MINI),
    ],
    see: [
      Locator.text('Ada-MacBook and Ada-Mini can’t be reached'),
      button('Add').disabled(),
    ],
    next: [
      scene('Ada-MacBook comes back', {
        steps: [Scene.control('connect', 'ComeBack', MACBOOK)],
        see: [noVideos],
      }),
    ],
  }),
];
