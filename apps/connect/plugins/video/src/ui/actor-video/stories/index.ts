import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Plugin } from '@kestack/connect-plugin/ui';
import { Video } from '../index.ts';

const story = Story.for(Video);

type Seen = Instance<typeof Video>;

const computersOf = (seen: Seen) =>
  seen.data?.computers?.value === undefined
    ? []
    : Plugin.computersOf(seen.data.computers.value);

const computerCountOf = (seen: Seen) => computersOf(seen).length;

const showing = (key: string) => (seen: Seen) => seen.model.picked === key;

const away = (computer: string) => (seen: Seen) =>
  computersOf(seen).some((each) => each.id === computer && !each.online);

const savedOn = (place: string, seen: Seen) => {
  const result = seen.data?.videos?.value;
  return seen.model.picked !== place ||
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

const turnedOff = (computer: string) =>
  Story.control('computers', 'PluginTurnedOff', { computer });

export const stories = [
  story('Opens Video on several Computers', {
    expect: (seen) =>
      computerCountOf(seen) === 3 && seen.model.picked === 'ada',
    next: [
      story('gets a video link shared from another app on the phone', {
        steps: [Story.control('computers', 'LinkShared', { url: SHARED })],
        expect: (seen) =>
          seen.model.shared.length === 0 && has('ada', SHARED, 'ready')(seen),
      }),
      story('picks Ada-MacBook', {
        steps: [story.send({ _tag: 'Picked', place: 'ada' })],
        expect: (seen) =>
          showing('ada')(seen) && has('ada', TALK, 'ready')(seen),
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
                  Story.control('computers', 'TrimHolds', {}),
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
                    steps: [Story.control('computers', 'TrimGoesOn', {})],
                    expect: trimmedReady,
                  }),
                  story('the cutting fails', {
                    steps: [
                      Story.control('computers', 'CuttingFails', {
                        why: 'ffmpeg could not cut the picture',
                      }),
                      Story.control('computers', 'TrimGoesOn', {}),
                    ],
                    expect: trimFailed('ffmpeg could not cut the picture'),
                  }),
                ],
              }),
              story('Claude goes away', {
                steps: [Story.control('computers', 'ClaudeGoesAway', {})],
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
                        Story.control(
                          'computers',
                          'SpeechModelUnreachable',
                          {},
                        ),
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
                    Story.control('computers', 'ComputerGoesAway', {
                      computer: 'ada',
                    }),
                    story.send({ _tag: 'Played', id: 'talk' }),
                  ],
                  expect: (seen) =>
                    away('ada')(seen) &&
                    seen.model.playing === 'talk' &&
                    seen.model.src === 'blob:fake/ada:talk',
                },
              ),
            ],
          }),
          story('saves a video link, and it downloads', {
            steps: [
              story.send({ _tag: 'Drafted', url: 'vimeo.com/22' }),
              story.send({ _tag: 'SaveAsked' }),
            ],
            expect: has('ada', 'https://vimeo.com/22', 'ready'),
            next: [
              story('pastes something that is not a link, which goes again', {
                steps: [
                  story.send({ _tag: 'Drafted', url: 'not a link' }),
                  story.send({ _tag: 'SaveAsked' }),
                ],
                expect: (seen) =>
                  (seen.model.problem ?? '').startsWith(
                    'That isn’t a web link',
                  ) &&
                  !savedOn('ada', seen).some(
                    (video) => video.url === 'not a link',
                  ),
              }),
              story(
                'Ada-MacBook stops answering, and a saved link goes again',
                {
                  steps: [
                    Story.control('computers', 'ComputerStopsAnswering', {
                      computer: 'ada',
                    }),
                    story.send({ _tag: 'Drafted', url: 'vimeo.com/33' }),
                    story.send({ _tag: 'SaveAsked' }),
                  ],
                  expect: (seen) =>
                    (seen.model.problem ?? '').startsWith('Couldn’t reach') &&
                    !savedOn('ada', seen).some(
                      (video) => video.url === 'vimeo.com/33',
                    ),
                },
              ),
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
      story('picks Basement NAS, which is away', {
        steps: [story.send({ _tag: 'Picked', place: 'nas' })],
        expect: (seen) => showing('nas')(seen) && away('nas')(seen),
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
      story('does not save it', {
        steps: [story.send({ _tag: 'AddDismissed' })],
        expect: (seen) =>
          seen.data?.asked?.value === null &&
          seen.model.addClosed &&
          !savedOn('ada', seen).some((video) => video.url === SHARED),
      }),
    ],
  }),
  story('Opens Video on one Computer', {
    steps: [turnedOff('studio'), turnedOff('nas')],
    expect: (seen) => computerCountOf(seen) === 1,
  }),
];
