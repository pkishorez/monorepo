import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Video } from '../index.ts';

const story = Story.for(Video);

type Seen = Instance<typeof Video>;

const showing = (id: string) => (seen: Seen) => seen.props?.computer.id === id;

const savedOn = (place: string, seen: Seen) => {
  const result = seen.data?.videos?.value;
  return !showing(place)(seen) ||
    result === undefined ||
    result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const has = (place: string, url: string, state: string) => (seen: Seen) =>
  savedOn(place, seen).some(
    (video) =>
      video.url === url && video.state === state && video._meta !== undefined,
  );

const kept = (key: string) => (seen: Seen) =>
  (seen.data?.copies?.value ?? []).some(
    (copy) => copy.key === key && copy.state === 'kept',
  );

const editOf = (id: string) => (seen: Seen) =>
  savedOn('ada', seen).find((video) => video.id === id)?.edit ?? null;

const trimmedCopiesOf = (seen: Seen) =>
  (seen.data?.copies?.value ?? []).filter(({ key }) =>
    key.startsWith('ada:talk:trimmed'),
  );

const keepsThisTrim = (seen: Seen) => {
  const copies = trimmedCopiesOf(seen);
  return (
    copies.length === 1 &&
    copies[0]!.state === 'kept' &&
    copies[0]!.key === `ada:talk:trimmed:${editOf('talk')(seen)?.askedAt}`
  );
};

const trimmedReady = (seen: Seen) => editOf('talk')(seen)?.state === 'ready';

const trimFailed = (why: string) => (seen: Seen) => {
  const edit = editOf('talk')(seen);
  return edit?.state === 'failed' && (edit.error ?? '').includes(why);
};

const transcribed = (seen: Seen) => {
  const transcript = seen.data?.transcript?.value;
  return (
    seen.model.watching &&
    transcript !== null &&
    transcript !== undefined &&
    transcript.ready &&
    transcript.lines.length > 0
  );
};

const summed = (seen: Seen) => {
  const summary = seen.data?.summary?.value;
  return (
    seen.model.pane === 'summary' &&
    summary !== null &&
    summary !== undefined &&
    summary.ready &&
    summary.chapters.length > 0
  );
};

const trimmingTalk = story.send({
  _tag: 'TrimAsked',
  id: 'talk',
  choice: 'normal',
});

const TALK = 'https://vimeo.com/76979871';

const SHARED = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const saves = (url: string) => [
  story.send({ _tag: 'Drafted', url }),
  story.send({ _tag: 'SaveAsked' }),
];

const unsaved = (url: string, refused: boolean) => (seen: Seen) =>
  seen.model.unsaved.some(
    ({ change, refused: isRefused }) =>
      change._tag === 'Save' && change.url === url && isRefused === refused,
  ) && !savedOn('ada', seen).some((video) => video.url === url);

const later = {
  _tag: 'Save',
  url: 'vimeo.com/33',
  link: null,
  asked: false,
} as const;

export const stories = [
  story('Opens Video', {
    expect: (seen) =>
      showing('ada')(seen) && seen.props?.computer.reachable === true,
    next: [
      story('gets a video link shared from another app on the phone', {
        steps: [Story.control('connect', 'LinkShared', { url: SHARED })],
        expect: (seen) =>
          seen.model.shared.length === 0 && has('ada', SHARED, 'ready')(seen),
      }),
      story('sees the videos on Ada-MacBook', {
        expect: has('ada', TALK, 'ready'),
        next: [
          story('plays the talk from Ada-MacBook', {
            steps: [story.send({ _tag: 'Played', id: 'talk' })],
            expect: (seen) =>
              seen.model.playing === 'talk' && seen.model.src === null,
            next: [
              story('trims the talk', {
                steps: [trimmingTalk],
                expect: trimmedReady,
                next: [
                  story('switches to the trimmed talk', {
                    steps: [
                      story.send({ _tag: 'VersionPicked', version: 'trimmed' }),
                    ],
                    expect: (seen) => seen.model.version === 'trimmed',
                    next: [
                      story('watches it full screen, with its transcript', {
                        steps: [story.send({ _tag: 'WatchOpened' })],
                        expect: transcribed,
                        next: [
                          story('reads its summary and chapters', {
                            steps: [
                              story.send({
                                _tag: 'PanePicked',
                                pane: 'summary',
                              }),
                            ],
                            expect: summed,
                          }),
                        ],
                      }),
                    ],
                  }),
                  story('keeps the trimmed talk on this device', {
                    steps: [
                      story.send({ _tag: 'KeepTrimmedAsked', id: 'talk' }),
                    ],
                    expect: keepsThisTrim,
                    next: [
                      story('trims it again, and the old copy goes', {
                        steps: [
                          story.send({
                            _tag: 'TrimAsked',
                            id: 'talk',
                            choice: 'heavy',
                          }),
                        ],
                        expect: (seen) =>
                          trimmedReady(seen) &&
                          editOf('talk')(seen)?.choice === 'heavy' &&
                          trimmedCopiesOf(seen).length === 0,
                      }),
                      story('removes the talk, with its copies', {
                        steps: [story.send({ _tag: 'Removed', id: 'talk' })],
                        expect: (seen) =>
                          editOf('talk')(seen) === null &&
                          (seen.data?.copies?.value ?? []).length === 0,
                      }),
                    ],
                  }),
                ],
              }),
              story('trims the talk, and the cutting takes a while', {
                steps: [
                  Story.control('connect', 'TrimHolds', {}),
                  trimmingTalk,
                ],
                expect: (seen) => {
                  const edit = editOf('talk')(seen);
                  return edit?.state === 'working' && edit.step === 'cutting';
                },
                next: [
                  story('cancels the trim', {
                    steps: [story.send({ _tag: 'TrimCancelled', id: 'talk' })],
                    expect: (seen) => editOf('talk')(seen) === null,
                  }),
                  story('the trim finishes', {
                    steps: [Story.control('connect', 'TrimGoesOn', {})],
                    expect: trimmedReady,
                  }),
                  story('the cutting fails', {
                    steps: [
                      Story.control('connect', 'CuttingFails', {
                        why: 'ffmpeg could not cut the picture',
                      }),
                      Story.control('connect', 'TrimGoesOn', {}),
                    ],
                    expect: trimFailed('ffmpeg could not cut the picture'),
                  }),
                ],
              }),
              story('Claude goes away', {
                steps: [Story.control('connect', 'ClaudeGoesAway', {})],
                expect: () => true,
                next: [
                  story('trims the talk without Claude', {
                    steps: [trimmingTalk],
                    expect: (seen) =>
                      trimmedReady(seen) &&
                      (editOf('talk')(seen)?.missing ?? '').includes(
                        'not signed in',
                      ),
                    next: [
                      story(
                        'watches it full screen, and sees why there is no summary',
                        {
                          steps: [
                            story.send({ _tag: 'WatchOpened' }),
                            story.send({ _tag: 'PanePicked', pane: 'summary' }),
                          ],
                          expect: (seen) =>
                            seen.data?.summary?.value?.ready === false &&
                            seen.data.summary.value.why !== null,
                        },
                      ),
                    ],
                  }),
                  story(
                    'the speech model can’t be fetched, and the trim fails',
                    {
                      steps: [
                        Story.control('connect', 'SpeechModelUnreachable', {}),
                        trimmingTalk,
                      ],
                      expect: trimFailed('Could not reach huggingface.co'),
                    },
                  ),
                ],
              }),
            ],
          }),
          story('keeps the talk on this device', {
            steps: [story.send({ _tag: 'KeepAsked', id: 'talk' })],
            expect: kept('ada:talk'),
            next: [
              story(
                'Ada-MacBook goes away, and the talk plays from this device',
                {
                  steps: [
                    Story.control('connect', 'ComputerGoesAway', {
                      computer: 'ada',
                    }),
                    story.send({ _tag: 'Played', id: 'talk' }),
                  ],
                  expect: (seen) =>
                    seen.props?.computer.reachable === false &&
                    seen.model.playing === 'talk' &&
                    seen.model.src === 'blob:fake/ada:talk',
                },
              ),
            ],
          }),
          story('saves a video link, and it downloads', {
            steps: saves('vimeo.com/22'),
            expect: has('ada', 'https://vimeo.com/22', 'ready'),
            next: [
              story('pastes something that is not a link', {
                steps: saves('not a link'),
                expect: unsaved('not a link', true),
              }),
              story('Ada-MacBook stops answering, and a link isn’t saved', {
                steps: [
                  Story.control('connect', 'ComputerStopsAnswering', {
                    computer: 'ada',
                  }),
                  ...saves(later.url),
                ],
                expect: unsaved(later.url, false),
                next: [
                  story('tries again once Ada-MacBook answers', {
                    steps: [
                      Story.control('connect', 'ComputerComesBack', {
                        computer: 'ada',
                      }),
                      story.send({ _tag: 'ChangeRetried', change: later }),
                    ],
                    expect: (seen) =>
                      seen.model.unsaved.length === 0 &&
                      has('ada', 'https://vimeo.com/33', 'ready')(seen),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      story('trims a talk in German', {
        steps: [
          story.send({ _tag: 'TrimAsked', id: 'abroad', choice: 'normal' }),
        ],
        expect: (seen) =>
          (editOf('abroad')(seen)?.error ?? '').startsWith(
            'This video is in German',
          ),
      }),
    ],
  }),
  story('Opens Video from a link to save', {
    steps: [Story.control('address', 'OpenedWithLink', { url: SHARED })],
    expect: (seen) =>
      seen.data?.asked?.value === SHARED && !seen.model.addClosed,
    next: [
      story('saves it', {
        steps: [story.send({ _tag: 'AddConfirmed' })],
        expect: (seen) =>
          seen.data?.asked?.value === null && has('ada', SHARED, 'ready')(seen),
      }),
      story('saves it on Studio, which is shown', {
        steps: [
          story.send({ _tag: 'AddPicked', computer: 'studio' }),
          story.send({ _tag: 'AddConfirmed' }),
        ],
        expect: (seen) =>
          seen.data?.asked?.value === null &&
          has('studio', SHARED, 'ready')(seen),
      }),
      story('does not save it', {
        steps: [story.send({ _tag: 'AddDismissed' })],
        expect: (seen) =>
          seen.data?.asked?.value === null &&
          seen.model.addClosed &&
          !savedOn('ada', seen).some((video) => video.url === SHARED),
      }),
    ],
  }),
];
