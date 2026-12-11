import { Story } from '@kestack/kabuki/fake';
import type { Instance, InstanceOf } from '@kestack/kabuki/types';
import { Opened } from '../index.ts';
import { type OpenedShape, playingOf, srcOf } from '../logic/shared/index.ts';

const story = Story.for(Opened);

type Seen = InstanceOf<typeof OpenedShape>;

const when =
  (holds: (seen: Seen) => boolean) => (seen: Instance<typeof Opened>) =>
    seen.props !== undefined &&
    seen.data !== undefined &&
    holds(seen as unknown as Seen);

const editOf = (seen: Seen) => seen.props.item.edit;

const isShort = (seen: Seen) => editOf(seen)?.state === 'ready';

const summed = (seen: Seen) => {
  const { value } = seen.data.summary;
  return value?.ready === true && value.points.length > 0;
};

const trimFailed = (why: string) => (seen: Seen) =>
  editOf(seen)?.state === 'failed' && (editOf(seen)?.error ?? '').includes(why);

const shortens = story.send({ _tag: 'ShortenAsked', choice: 'normal' });

const pickTab = (tab: 'summary' | 'transcript' | 'cuts') =>
  story.send({ _tag: 'TabPicked', tab });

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
            (seen.data.transcript.value?.lines ?? []).length > 0 &&
            seen.data.transcript.value?.version === 'trimmed',
        ),
        next: [
          story('turns to the full video', {
            steps: [story.send({ _tag: 'VersionPicked', version: 'original' })],
            expect: when(
              (seen) =>
                playingOf(seen)?.version === 'original' &&
                seen.data.transcript.value?.version === 'original',
            ),
          }),
        ],
      }),
      story('looks at what was cut', {
        steps: [pickTab('cuts')],
        expect: when((seen) =>
          (seen.data.cuts.value?.cuts ?? []).some(({ kind }) => kind === 'ad'),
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
                editOf(seen)?.choice === 'normal' &&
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
        expect: when((seen) => editOf(seen) === null),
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
            seen.data.summary.value?.ready === false,
        ),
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
    expect: when((seen) => srcOf(seen) === 'blob:fake/ada:talk'),
  }),
];

export const lostStories = [
  story('it can’t play, since neither copy can be reached', {
    expect: when(
      (seen) => seen.model.broken.length === 1 && playingOf(seen) === null,
    ),
  }),
];

export const bookmarkStories = [
  story('sums up its page', {
    steps: [story.send({ _tag: 'RetryPressed' })],
    expect: when((seen) => seen.props.item.state === 'ready' && summed(seen)),
  }),
];
