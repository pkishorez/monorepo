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

const away = (computer: string) =>
  Story.control('connect', 'ComputerGoesAway', { computer });

const goesOn = Story.control('connect', 'MakingGoesOn', {});

const watching = (explainer: Seen) => explainer.model.watching;

export const stories = [
  story(
    'Opens AI Explainer with one Computer online, which has made nothing yet',
    {
      about:
        'Only the studio Computer can be reached, and it has made no series: the empty screen points to the chat, where the agent proposes a series for the User to approve.',
      steps: [away('ada')],
      expect: (explainer) =>
        explainer.props?.computer.id === 'studio' &&
        rows(explainer)?.length === 0,
    },
  ),
  story('Opens AI Explainer on two Computers', {
    about:
      'Ada’s Computer and the studio are both online; the page shows Ada’s, and the header picks the other.',
    expect: (explainer) =>
      explainer.props?.computer.id === 'ada' &&
      (explainer.props.computers.length ?? 0) > 1 &&
      rows(explainer)?.length === 4,
    next: [
      story('Ada’s Computer needs an update', {
        about:
          'Its actions changed in a way this page can’t call, so the series stay, read-only, until it updates.',
        steps: [
          Story.control('connect', 'ComputerNeedsUpdate', { computer: 'ada' }),
        ],
        expect: (explainer) =>
          explainer.props?.computer.reachable === false &&
          explainer.props.computer.trouble?.text ===
            'Update required on Ada-MacBook' &&
          rows(explainer)?.length === 4,
        next: [
          story('Ada’s Computer updates', {
            steps: [
              Story.control('connect', 'ComputerUpdates', { computer: 'ada' }),
            ],
            expect: (explainer) => explainer.props?.computer.reachable === true,
          }),
        ],
      }),
    ],
  }),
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
          'Two lessons can be watched already; the page says which one is being made, and how far it is.',
        steps: [story.send({ _tag: 'SeriesOpened', id: 'retries' })],
        expect: (explainer) =>
          explainer.model.folder === 'retries' &&
          job(explainer, 'retries')?.state === 'working' &&
          job(explainer, 'retries')?.progress ===
            'Lesson 3 of 4 · drawing the video, 45%',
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
          'The video tools on this Computer, and where the OpenRouter key Gemini narration needs is set: Settings → Computers → Keys.',
        steps: [story.send({ _tag: 'SettingsOpened' })],
        expect: (explainer) => explainer.model.settings,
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
