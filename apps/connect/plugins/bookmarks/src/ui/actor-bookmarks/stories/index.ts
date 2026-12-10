import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Plugin } from '@kestack/connect-plugin/ui';
import { Bookmarks } from '../index.ts';

const story = Story.for(Bookmarks);

type Seen = Instance<typeof Bookmarks>;

const computersOf = (seen: Seen) =>
  seen.data?.computers?.value === undefined
    ? []
    : Plugin.computersOf(seen.data.computers.value);

const computerCountOf = (seen: Seen) => computersOf(seen).length;

const savedOn = (seen: Seen) => {
  const result = seen.data?.bookmarks?.value;
  return result === undefined || result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const showing = (key: string) => (seen: Seen) => seen.model.picked === key;

const away = (computer: string) => (seen: Seen) =>
  computersOf(seen).some((each) => each.id === computer && !each.online);

const keeps = (url: string, title: string) => (seen: Seen) =>
  savedOn(seen).some(
    (bookmark) =>
      bookmark.url === url &&
      bookmark.title === title &&
      bookmark._meta !== undefined,
  );

const POST = 'https://example.com/post';

const VIDEO = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const turnedOff = (computer: string) =>
  Story.control('computers', 'PluginTurnedOff', { computer });

const SHARED = 'https://example.com/shared-from-safari';

export const stories = [
  story('Opens Bookmarks on several Computers', {
    expect: (seen) =>
      computerCountOf(seen) === 3 && seen.model.picked === 'ada',
    next: [
      story('gets a link shared from another app on the phone', {
        steps: [Story.control('computers', 'LinkShared', { url: SHARED })],
        expect: (seen) =>
          seen.model.shared.length === 0 &&
          savedOn(seen).some((bookmark) => bookmark.url === SHARED),
      }),
      story('picks Ada-MacBook', {
        steps: [story.send({ _tag: 'Picked', place: 'ada' })],
        expect: showing('ada'),
        next: [
          story('saves a link, and its title arrives', {
            steps: [
              story.send({ _tag: 'Drafted', url: 'example.com/post' }),
              story.send({ _tag: 'SaveAsked' }),
            ],
            expect: keeps(POST, 'A post worth reading'),
            next: [
              story('searches for words in its title', {
                steps: [
                  story.send({ _tag: 'Searched', text: 'worth reading' }),
                ],
                expect: (seen) =>
                  seen.model.query === 'worth reading' &&
                  keeps(POST, 'A post worth reading')(seen),
              }),
              story('saves a video link, and shows only videos', {
                steps: [
                  story.send({ _tag: 'Drafted', url: VIDEO }),
                  story.send({ _tag: 'SaveAsked' }),
                  story.send({ _tag: 'Filtered', filter: 'videos' }),
                ],
                expect: (seen) =>
                  seen.model.filter === 'videos' &&
                  savedOn(seen).some(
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
                  keeps(POST, 'A post worth reading')(seen),
              }),
            ],
          }),
          story('pastes something that is not a link, which goes again', {
            steps: [
              story.send({ _tag: 'Drafted', url: 'not a link' }),
              story.send({ _tag: 'SaveAsked' }),
            ],
            expect: (seen) =>
              (seen.model.problem ?? '').startsWith('That isn’t a web link') &&
              !savedOn(seen).some((bookmark) => bookmark.url === 'not a link'),
          }),
          story('Ada-MacBook stops answering', {
            steps: [
              Story.control('computers', 'ComputerStopsAnswering', {
                computer: 'ada',
              }),
            ],
            expect: showing('ada'),
            next: [
              story('saves a link, which goes again', {
                steps: [
                  story.send({ _tag: 'Drafted', url: 'example.com/later' }),
                  story.send({ _tag: 'SaveAsked' }),
                ],
                expect: (seen) =>
                  (seen.model.problem ?? '').startsWith('Couldn’t reach') &&
                  savedOn(seen).length === 0,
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
  story('Opens Bookmarks on one Computer', {
    steps: [turnedOff('studio'), turnedOff('nas')],
    expect: (seen) => computerCountOf(seen) === 1,
  }),
];
