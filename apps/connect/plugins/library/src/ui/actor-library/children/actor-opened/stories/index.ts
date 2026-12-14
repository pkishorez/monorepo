import { Story } from '@kestack/kabuki/fake';
import type { Instance, InstanceOf } from '@kestack/kabuki/types';
import { Opened } from '../index.ts';
import {
  type OpenedShape,
  playingOf,
  srcOf,
  type Tab,
  tabOf,
  tabsOf,
  unplayableOf,
} from '../logic/shared/index.ts';

const story = Story.for(Opened);

type Seen = InstanceOf<typeof OpenedShape>;

const when =
  (holds: (seen: Seen) => boolean) => (seen: Instance<typeof Opened>) =>
    seen.props !== undefined &&
    seen.data !== undefined &&
    holds(seen as unknown as Seen);

const editOf = (seen: Seen) => seen.props.item.edit;

const isShort = (seen: Seen) =>
  editOf(seen)?.state === 'ready' && editOf(seen)?.file !== null;

const notesOf = (seen: Seen) => seen.data.read.value?.notes ?? null;

const summed = (seen: Seen) => {
  const summary = notesOf(seen)?.summary;
  return summary?.ready === true && summary.points.length > 0;
};

const heard = (seen: Seen) => (notesOf(seen)?.original.lines ?? []).length > 0;

const trimFailed = (why: string) => (seen: Seen) =>
  editOf(seen)?.state === 'failed' && (editOf(seen)?.error ?? '').includes(why);

const wants = (want: 'ready' | 'summary' | 'download') =>
  story.send({ _tag: 'WantAsked', want });

const shortens = wants('ready');

const pickTab = (tab: Tab) => story.send({ _tag: 'TabPicked', tab });

export const talkStories = [
  story('shortens it', {
    steps: [shortens],
    expect: when(
      (seen) =>
        isShort(seen) && summed(seen) && playingOf(seen)?.version === 'trimmed',
    ),
    next: [
      story('reads its transcript', {
        steps: [pickTab('transcript')],
        expect: when(
          (seen) =>
            tabOf(seen) === 'transcript' &&
            (notesOf(seen)?.trimmed.lines ?? []).length > 0,
        ),
        next: [
          story('turns to the full video', {
            steps: [story.send({ _tag: 'VersionPicked', version: 'original' })],
            expect: when(
              (seen) => playingOf(seen)?.version === 'original' && heard(seen),
            ),
          }),
        ],
      }),
      story('looks at what was cut', {
        steps: [story.send({ _tag: 'CutsOpened' })],
        expect: when(
          (seen) =>
            seen.model.cutting &&
            (notesOf(seen)?.cuts.cuts ?? []).some(({ kind }) => kind === 'ad'),
        ),
        next: [
          story('cuts it again, more heavily', {
            steps: [story.send({ _tag: 'ShortenAsked', choice: 'heavy' })],
            expect: when(
              (seen) => isShort(seen) && editOf(seen)?.choice === 'heavy',
            ),
          }),
          story('cuts it again, which fails, and the short version stays', {
            steps: [
              Story.control('connect', 'CuttingFails', {
                why: 'ffmpeg could not cut the picture',
              }),
              story.send({ _tag: 'ShortenAsked', choice: 'heavy' }),
            ],
            expect: when(
              (seen) =>
                isShort(seen) &&
                editOf(seen)?.choice === 'light' &&
                (editOf(seen)?.error ?? '').includes('ffmpeg') &&
                summed(seen),
            ),
          }),
        ],
      }),
    ],
  }),
  story('shortens it, and the cutting takes a while', {
    steps: [Story.control('connect', 'CuttingHolds', {}), shortens],
    expect: when(
      (seen) =>
        editOf(seen)?.state === 'working' &&
        editOf(seen)?.step === 'cutting' &&
        srcOf(seen) !== null,
    ),
    next: [
      story('stops it', {
        steps: [story.send({ _tag: 'ShortenStopped' })],
        expect: when(
          (seen) =>
            editOf(seen) === null && seen.props.item.want === 'download',
        ),
      }),
      story('the cutting goes on', {
        steps: [Story.control('connect', 'CuttingGoesOn', {})],
        expect: when(isShort),
      }),
      story('the cutting fails', {
        steps: [
          Story.control('connect', 'CuttingFails', {
            why: 'ffmpeg could not cut the picture',
          }),
          Story.control('connect', 'CuttingGoesOn', {}),
        ],
        expect: when(trimFailed('ffmpeg could not cut the picture')),
      }),
    ],
  }),
  story('wants only its summary, and the video goes', {
    steps: [wants('summary')],
    expect: when((seen) => summed(seen) && playingOf(seen) === null),
    next: [
      story('wants the video after all', {
        steps: [shortens],
        expect: when(
          (seen) => isShort(seen) && playingOf(seen)?.version === 'trimmed',
        ),
      }),
    ],
  }),
  story('Claude goes away', {
    steps: [Story.control('connect', 'ClaudeGoesAway', {})],
    expect: when(() => true),
    next: [
      story('shortens it without Claude, so there is no summary', {
        steps: [shortens],
        expect: when(
          (seen) =>
            isShort(seen) &&
            (editOf(seen)?.missing ?? '').includes('not signed in') &&
            notesOf(seen)?.summary.ready === false &&
            heard(seen),
        ),
        next: [
          story('Claude comes back, and it tries again', {
            steps: [
              Story.control('connect', 'ClaudeComesBack', {}),
              story.send({ _tag: 'RetryPressed' }),
            ],
            expect: when(summed),
          }),
        ],
      }),
      story('wants only its summary, which can’t be written yet', {
        steps: [wants('summary')],
        expect: when(
          (seen) =>
            playingOf(seen) === null &&
            notesOf(seen)?.summary.ready === false &&
            (editOf(seen)?.error ?? editOf(seen)?.missing ?? '').includes(
              'not signed in',
            ),
        ),
        next: [
          story('Claude comes back, and it tries again', {
            steps: [
              Story.control('connect', 'ClaudeComesBack', {}),
              story.send({ _tag: 'RetryPressed' }),
            ],
            expect: when(summed),
          }),
        ],
      }),
      story('the speech model can’t be fetched, and shortening fails', {
        steps: [
          Story.control('connect', 'SpeechModelUnreachable', {}),
          shortens,
        ],
        expect: when(trimFailed('Could not reach huggingface.co')),
      }),
    ],
  }),
];

export const germanStories = [
  story('shortens it, which works only in English', {
    steps: [shortens],
    expect: when(trimFailed('This video is in German')),
  }),
];

export const failedStories = [
  story('tries again, and it downloads', {
    steps: [story.send({ _tag: 'RetryPressed' })],
    expect: when(
      (seen) => seen.props.item.state === 'ready' && srcOf(seen) !== null,
    ),
  }),
];

export const keptStories = [
  story('plays from this device', {
    expect: when(
      (seen) => seen.model.file?.key === 'ada:talk' && srcOf(seen) !== null,
    ),
  }),
];

export const lostStories = [
  story('it can’t play, since neither copy can be reached', {
    expect: when(
      (seen) => seen.model.broken.length === 1 && playingOf(seen) === null,
    ),
  }),
];

export const unlinkedStories = [
  story('it says it can’t play here, and offers the web', {
    expect: when((seen) => unplayableOf(seen) && srcOf(seen) === null),
  }),
];

export const keptNotesStories = [
  story('reads its text from this device', {
    steps: [pickTab('read')],
    expect: when(
      (seen) =>
        !seen.props.item.online &&
        tabOf(seen) === 'read' &&
        notesOf(seen)?.text.ready === true,
    ),
  }),
];

export const bookmarkStories = [
  story('reads its page again, and sums it up', {
    steps: [story.send({ _tag: 'RetryPressed' })],
    expect: when((seen) => seen.props.item.state === 'ready' && summed(seen)),
    next: [
      story('reads its text', {
        steps: [pickTab('read')],
        expect: when(
          (seen) =>
            tabOf(seen) === 'read' && notesOf(seen)?.text.ready === true,
        ),
      }),
      story('wants only its summary, and there is no text to read', {
        steps: [wants('summary')],
        expect: when((seen) => summed(seen) && !tabsOf(seen).includes('read')),
      }),
    ],
  }),
];
