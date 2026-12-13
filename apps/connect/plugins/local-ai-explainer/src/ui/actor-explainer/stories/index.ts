import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Explainer } from '../index.ts';
import { seriesOf, setupOf, statusOf } from '../logic/shared/index.ts';

const story = Story.for(Explainer);

type Seen = Instance<typeof Explainer>;

type Data = Parameters<typeof seriesOf>[0];

const of = (explainer: Seen) => explainer as unknown as Data;

const rows = (explainer: Seen) =>
  explainer.data === undefined ? null : seriesOf(of(explainer));

const job = (explainer: Seen, id: string) =>
  rows(explainer)?.find((row) => row.id === id) ?? null;

const titled = (explainer: Seen, topic: string) =>
  rows(explainer)?.find((row) => row.topic === topic) ?? null;

const away = (computer: string) =>
  Story.control('connect', 'ComputerGoesAway', { computer });

const goesOn = Story.control('connect', 'MakingGoesOn', {});

const TOPIC = 'How tides work';

const watching = (explainer: Seen) => explainer.model.watching;

export const stories = [
  story(
    'Opens AI Explainer with one Computer online, which has made nothing yet',
    {
      about:
        'Only the studio Computer can be reached, and it has made no series: the empty screen, with one button to start.',
      steps: [away('ada')],
      expect: (explainer) =>
        explainer.props?.computer.id === 'studio' &&
        rows(explainer)?.length === 0,
      next: [
        story('starts a new series', {
          about:
            'The form asks only for a topic; the agent, narrator and length wait under Options.',
          steps: [
            story.send({ _tag: 'Opened' }),
            story.send({
              _tag: 'Edited',
              topic: TOPIC,
              agent: 'codex',
              model: '',
              voice: 'kokoro',
            }),
          ],
          expect: (explainer) => explainer.model.draft?.topic === TOPIC,
          next: [
            story('creates it', {
              about:
                'The series shows at once, before the Computer answers. Making it holds until the fake lets it go on.',
              steps: [story.send({ _tag: 'Submitted' })],
              expect: (explainer) =>
                explainer.model.draft === null &&
                titled(explainer, TOPIC)?.state === 'working',
              next: [
                story('making lessons goes on', {
                  about:
                    'Every lesson is made, and the series is ready to watch.',
                  steps: [goesOn],
                  expect: (explainer) =>
                    titled(explainer, TOPIC)?.state === 'ready' &&
                    titled(explainer, TOPIC)?.lessons.every(
                      ({ url }) => url,
                    ) === true,
                }),
                story('making lessons fails', {
                  about:
                    'The series says why it stopped, and offers to try again.',
                  steps: [
                    Story.control('connect', 'MakingFails', {
                      why: 'Codex isn’t signed in on this Computer. Run codex login, then try again.',
                    }),
                  ],
                  expect: (explainer) =>
                    titled(explainer, TOPIC)?.state === 'failed' &&
                    titled(explainer, TOPIC)?.progress.startsWith('Codex') ===
                      true,
                }),
              ],
            }),
            story('closes without creating it', {
              steps: [story.send({ _tag: 'Closed' })],
              expect: (explainer) =>
                explainer.model.draft === null && rows(explainer)?.length === 0,
            }),
          ],
        }),
      ],
    },
  ),
  story('Opens AI Explainer with one Computer online, which has series', {
    about:
      'Ada’s Computer: a lesson to continue, a series being made, one that failed and one watched to the end. Most stories start here.',
    steps: [away('studio')],
    expect: (explainer) =>
      explainer.props?.computer.id === 'ada' && rows(explainer)?.length === 4,
    next: [
      story('continues the lesson it left off', {
        about:
          'The Watch comes over the app: the video at the top, the series’ lessons and the transcript under it.',
        steps: [story.send({ _tag: 'LessonOpened', id: 'packets', lesson: 1 })],
        expect: (explainer) =>
          watching(explainer)?.id === 'packets' &&
          watching(explainer)?.src !== '' &&
          watching(explainer)?.minimized === false,
        next: [
          story('minimizes it to keep browsing', {
            about:
              'The video goes on playing in the mini player above the tab bar.',
            steps: [story.send({ _tag: 'WatchMinimized', minimized: true })],
            expect: (explainer) => watching(explainer)?.minimized === true,
            next: [
              story('opens a series while it plays', {
                steps: [story.send({ _tag: 'SeriesOpened', id: 'utf8' })],
                expect: (explainer) =>
                  explainer.model.folder === 'utf8' &&
                  watching(explainer)?.minimized === true,
              }),
              story('opens it full again', {
                steps: [
                  story.send({ _tag: 'WatchMinimized', minimized: false }),
                ],
                expect: (explainer) => watching(explainer)?.minimized === false,
              }),
              story('closes it', {
                steps: [story.send({ _tag: 'WatchClosed' })],
                expect: (explainer) => watching(explainer) === null,
              }),
            ],
          }),
          story('marks it watched', {
            steps: [
              story.send({
                _tag: 'Watched',
                id: 'packets',
                lesson: 1,
                done: true,
              }),
            ],
            expect: (explainer) =>
              job(explainer, 'packets')?.watched.includes(1) === true,
            next: [
              story(
                'Ada’s Computer stops answering, and it marks it unwatched',
                {
                  about:
                    'The change is undone, and the Watch says the progress wasn’t saved, with a button to try again.',
                  steps: [
                    Story.control('connect', 'ComputerStopsAnswering', {
                      computer: 'ada',
                    }),
                    story.send({
                      _tag: 'Watched',
                      id: 'packets',
                      lesson: 1,
                      done: false,
                    }),
                  ],
                  expect: (explainer) =>
                    watching(explainer)?.problem ===
                      'Couldn’t save your progress.' &&
                    job(explainer, 'packets')?.watched.includes(1) === true,
                },
              ),
            ],
          }),
          story('Ada’s Computer goes away, and it watches on', {
            about:
              'Where it got to is kept on this device, and the home screen says it syncs later.',
            steps: [
              away('ada'),
              story.send({
                _tag: 'Position',
                id: 'packets',
                lesson: 1,
                seconds: 6,
              }),
            ],
            expect: (explainer) =>
              explainer.props?.computer.reachable === false &&
              explainer.model.pending.length === 1,
            next: [
              story('Ada’s Computer comes back', {
                about:
                  'What was kept here is sent, and nothing is left to sync.',
                steps: [
                  Story.control('connect', 'ComputerComesBack', {
                    computer: 'ada',
                  }),
                ],
                expect: (explainer) =>
                  explainer.props?.computer.reachable === true &&
                  explainer.model.pending.length === 0,
              }),
            ],
          }),
        ],
      }),
      story('opens the series being made', {
        about:
          'Two lessons can be watched already; the page says which one is being made.',
        steps: [story.send({ _tag: 'SeriesOpened', id: 'retries' })],
        expect: (explainer) =>
          explainer.model.folder === 'retries' &&
          job(explainer, 'retries')?.state === 'working',
        next: [
          story('making lessons goes on', {
            steps: [goesOn],
            expect: (explainer) => job(explainer, 'retries')?.state === 'ready',
          }),
          story('opens how it was made', {
            about:
              'The agent, model and voice it used, and every step it took, folded away from the series.',
            steps: [story.send({ _tag: 'HistoryOpened' })],
            expect: (explainer) => explainer.model.history,
          }),
          story('goes back, and opens the series that failed', {
            about: 'It says what went wrong, with Try again as its one action.',
            steps: [
              story.send({ _tag: 'BackPressed' }),
              story.send({ _tag: 'SeriesOpened', id: 'raft' }),
            ],
            expect: (explainer) =>
              explainer.model.folder === 'raft' &&
              job(explainer, 'raft')?.state === 'failed',
            next: [
              story('tries again', {
                about:
                  'It queues behind the series being made, and starts from its first unfinished lesson.',
                steps: [story.send({ _tag: 'Retried', id: 'raft' })],
                expect: (explainer) =>
                  job(explainer, 'raft')?.state === 'queued',
              }),
            ],
          }),
        ],
      }),
      story('opens Settings', {
        about:
          'The video tools on this Computer, and the OpenRouter key Gemini narration needs.',
        steps: [story.send({ _tag: 'SettingsOpened' })],
        expect: (explainer) =>
          explainer.model.settings &&
          !explainer.model.checking &&
          explainer.model.keyState === 'missing',
        next: [
          story('another device saves a key, and it opens Settings again', {
            about:
              'Settings asks the Computer each time it opens; a key typed here is covered by the view test, since a one-use key can’t be replayed.',
            steps: [
              Story.control('connect', 'KeySavedElsewhere', {}),
              story.send({ _tag: 'BackPressed' }),
              story.send({ _tag: 'SettingsOpened' }),
            ],
            expect: (explainer) =>
              !explainer.model.checking && explainer.model.keyState === 'saved',
            next: [
              story('removes it', {
                steps: [story.send({ _tag: 'KeyRemoved' })],
                expect: (explainer) =>
                  !explainer.model.checking &&
                  explainer.model.keyState === 'missing',
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  story('Opens AI Explainer while the video tools are still being prepared', {
    about:
      'A fresh Computer installs Remotion, a browser and the Kokoro voice first. Lessons already made still play; new ones wait.',
    steps: [away('studio'), Story.control('connect', 'VideoToolsPrepare', {})],
    expect: (explainer) =>
      explainer.data !== undefined &&
      setupOf(of(explainer))?.phase === 'checking' &&
      rows(explainer)?.length === 4,
    next: [
      story('the video tools fail', {
        about:
          'Home says so in one line, with a button to Settings, which says why.',
        steps: [
          Story.control('connect', 'VideoToolsFail', {
            why: 'npm couldn’t reach its registry. Retrying in one minute.',
          }),
        ],
        expect: (explainer) =>
          explainer.data !== undefined &&
          statusOf(of(explainer))?.settings === true,
        next: [
          story('opens Settings', {
            steps: [story.send({ _tag: 'SettingsOpened' })],
            expect: (explainer) =>
              explainer.model.settings &&
              setupOf(of(explainer))?.phase === 'failed',
          }),
        ],
      }),
      story('the video tools get ready', {
        steps: [Story.control('connect', 'VideoToolsReady', {})],
        expect: (explainer) =>
          explainer.data !== undefined &&
          setupOf(of(explainer))?.phase === 'ready',
      }),
    ],
  }),
];
