import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Video } from '../index.ts';

const story = Story.for(Video);

type Seen = Instance<typeof Video>;

const computerCountOf = (seen: Seen) =>
  (seen.data?.computers?.value ?? []).length;

const showing = (key: string) => (seen: Seen) => seen.model.picked === key;

const away = (computer: string) => (seen: Seen) =>
  (seen.data?.computers?.value ?? []).some(
    (each) => each.id === computer && !each.online,
  );

const savedOn = (place: string, seen: Seen) =>
  seen.data?.everywhere?.value[place] ?? [];

const has = (place: string, url: string, state: string) => (seen: Seen) =>
  savedOn(place, seen).some(
    (video) => video.url === url && video.state === state,
  );

const kept = (key: string) => (seen: Seen) =>
  (seen.data?.copies?.value ?? []).some(
    (copy) => copy.key === key && copy.state === 'kept',
  );

const TALK = 'https://vimeo.com/76979871';

const SHARED = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const turnedOff = (computer: string) =>
  Story.control('computers', 'PluginTurnedOff', { computer });

export const stories = [
  story('Opens Video on several Computers', {
    expect: (seen) => computerCountOf(seen) === 3 && seen.model.picked === null,
    next: [
      story('picks Ada-MacBook', {
        steps: [story.send({ _tag: 'Picked', place: 'ada' })],
        expect: (seen) =>
          showing('ada')(seen) && has('ada', TALK, 'ready')(seen),
        next: [
          story('plays the talk from Ada-MacBook', {
            steps: [story.send({ _tag: 'Played', id: 'talk' })],
            expect: (seen) =>
              seen.model.playing === 'talk' && seen.model.src === null,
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
              story('pastes something that is not a link', {
                steps: [
                  story.send({ _tag: 'Drafted', url: 'not a link' }),
                  story.send({ _tag: 'SaveAsked' }),
                ],
                expect: (seen) =>
                  !seen.model.saving &&
                  (seen.model.problem ?? '').startsWith(
                    'That isn’t a web link',
                  ),
              }),
            ],
          }),
        ],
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
