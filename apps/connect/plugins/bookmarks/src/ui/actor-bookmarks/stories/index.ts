import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Bookmarks } from '../index.ts';

const story = Story.for(Bookmarks);

type Seen = Instance<typeof Bookmarks>;

const savedOn = (seen: Seen) => {
  const result = seen.data?.bookmarks?.value;
  return result === undefined || result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const keeps = (url: string, title: string) => (seen: Seen) =>
  savedOn(seen).some(
    (bookmark) =>
      bookmark.url === url &&
      bookmark.title === title &&
      bookmark._meta !== undefined,
  );

const POST = 'https://example.com/post';

const VIDEO = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const SHARED = 'https://example.com/shared-from-safari';

const on = (name: string, computer = 'ada') =>
  Story.control('connect', name, { computer });

const saves = (url: string) => [
  story.send({ _tag: 'Drafted', url }),
  story.send({ _tag: 'SaveAsked' }),
];

const unsaved = (url: string, refused: boolean) => (seen: Seen) =>
  seen.model.unsaved.some(
    (each) =>
      each.change._tag === 'Save' &&
      each.change.url === url &&
      each.refused === refused,
  ) && savedOn(seen).length === 0;

const later = { _tag: 'Save', url: 'example.com/later', link: null } as const;

export const stories = [
  story('Opens Bookmarks', {
    expect: ({ props }) =>
      props?.computer.id === 'ada' && props.computer.reachable,
    next: [
      story('gets a link shared from another app on the phone', {
        steps: [Story.control('connect', 'LinkShared', { url: SHARED })],
        expect: (seen) =>
          seen.model.shared.length === 0 &&
          savedOn(seen).some((bookmark) => bookmark.url === SHARED),
      }),
      story('saves a link, and its title arrives', {
        steps: saves('example.com/post'),
        expect: keeps(POST, 'A post worth reading'),
        next: [
          story('searches for words in its title', {
            steps: [story.send({ _tag: 'Searched', text: 'worth reading' })],
            expect: (seen) =>
              seen.model.query === 'worth reading' &&
              keeps(POST, 'A post worth reading')(seen),
          }),
          story('saves a video link, and shows only videos', {
            steps: [
              ...saves(VIDEO),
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
          story('its Computer goes away, and the link stays', {
            steps: [on('ComputerGoesAway')],
            expect: (seen) =>
              seen.props?.computer.reachable === false &&
              keeps(POST, 'A post worth reading')(seen),
          }),
        ],
      }),
      story('pastes something wrong', {
        steps: saves('not a link'),
        expect: unsaved('not a link', true),
        next: [
          story('its Computer stops answering', {
            steps: [
              story.send({
                _tag: 'Dropped',
                change: { _tag: 'Save', url: 'not a link', link: null },
              }),
              on('ComputerStopsAnswering'),
            ],
            expect: ({ model }) => model.unsaved.length === 0,
            next: [
              story('saves a link, which isn’t saved', {
                steps: saves(later.url),
                expect: unsaved(later.url, false),
                next: [
                  story('tries again once its Computer answers', {
                    steps: [
                      on('ComputerComesBack'),
                      story.send({ _tag: 'RetryAsked', change: later }),
                    ],
                    expect: (seen) =>
                      seen.model.unsaved.length === 0 &&
                      savedOn(seen).some(
                        ({ url }) => url === 'https://example.com/later',
                      ),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
];
