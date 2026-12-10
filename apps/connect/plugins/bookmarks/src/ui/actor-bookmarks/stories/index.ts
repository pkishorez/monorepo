import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Bookmarks } from '../index.ts';

const story = Story.for(Bookmarks);

type Seen = Instance<typeof Bookmarks>;

const computerCountOf = (seen: Seen) =>
  (seen.data?.computers?.value ?? []).length;

const showing = (key: string) => (seen: Seen) => seen.model.picked === key;

const away = (computer: string) => (seen: Seen) =>
  (seen.data?.computers?.value ?? []).some(
    (each) => each.id === computer && !each.online,
  );

const savedOn = (place: string, seen: Seen) =>
  seen.data?.everywhere?.value[place] ?? [];

const keeps = (place: string, url: string, title: string) => (seen: Seen) =>
  !seen.model.saving &&
  savedOn(place, seen).some(
    (bookmark) => bookmark.url === url && bookmark.title === title,
  );

const POST = 'https://example.com/post';

const VIDEO = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const turnedOff = (computer: string) =>
  Story.control('computers', 'PluginTurnedOff', { computer });

export const stories = [
  story('Opens Bookmarks on several Computers', {
    expect: (seen) => computerCountOf(seen) === 3 && seen.model.picked === null,
    next: [
      story('picks Ada-MacBook', {
        steps: [story.send({ _tag: 'Picked', place: 'ada' })],
        expect: showing('ada'),
        next: [
          story('saves a link, and its title arrives', {
            steps: [
              story.send({ _tag: 'Drafted', url: 'example.com/post' }),
              story.send({ _tag: 'SaveAsked' }),
            ],
            expect: keeps('ada', POST, 'A post worth reading'),
            next: [
              story('searches for words in its title', {
                steps: [
                  story.send({ _tag: 'Searched', text: 'worth reading' }),
                ],
                expect: (seen) =>
                  seen.model.query === 'worth reading' &&
                  keeps('ada', POST, 'A post worth reading')(seen),
              }),
              story('saves a video link, and shows only videos', {
                steps: [
                  story.send({ _tag: 'Drafted', url: VIDEO }),
                  story.send({ _tag: 'SaveAsked' }),
                  story.send({ _tag: 'Filtered', filter: 'videos' }),
                ],
                expect: (seen) =>
                  seen.model.filter === 'videos' &&
                  savedOn('ada', seen).some(
                    (bookmark) =>
                      bookmark.url === VIDEO &&
                      bookmark.video &&
                      bookmark.title === 'A video worth watching',
                  ),
              }),
              story('Ada-MacBook goes away', {
                steps: [
                  Story.control('computers', 'ComputerGoesAway', {
                    computer: 'ada',
                  }),
                ],
                expect: (seen) =>
                  away('ada')(seen) &&
                  keeps('ada', POST, 'A post worth reading')(seen),
              }),
            ],
          }),
          story('pastes something that is not a link', {
            steps: [
              story.send({ _tag: 'Drafted', url: 'not a link' }),
              story.send({ _tag: 'SaveAsked' }),
            ],
            expect: (seen) =>
              !seen.model.saving &&
              (seen.model.problem ?? '').startsWith('That isn’t a web link'),
          }),
        ],
      }),
      story('picks Basement NAS, which is away', {
        steps: [story.send({ _tag: 'Picked', place: 'nas' })],
        expect: (seen) => showing('nas')(seen) && away('nas')(seen),
      }),
    ],
  }),
  story('Opens Bookmarks on one Computer', {
    steps: [turnedOff('studio'), turnedOff('nas')],
    expect: (seen) => computerCountOf(seen) === 1,
  }),
];
