import { Story } from '@kestack/kabuki/fake';
import type { Instance, InstanceOf } from '@kestack/kabuki/types';
import {
  bookmarkStories,
  failedStories,
  lostStories,
  germanStories,
  keptNotesStories,
  keptStories,
  talkStories,
} from '../children/actor-opened/stories/index.ts';
import { Library } from '../index.ts';
import {
  allOf,
  choosingOf,
  type Draft,
  draftedOf,
  filingOf,
  foldersOf,
  foundOf,
  heardOf,
  hereOf,
  insideOf,
  isAway,
  isKept,
  isShort,
  itemAt,
  type LibraryShape,
  nextOf,
  openedOf,
  playingItemOf,
  removingOf,
  type Where,
  unsavedRenamesOf,
} from '../logic/shared/index.ts';

const story = Story.for(Library);

type Seen = InstanceOf<typeof LibraryShape>;

const when =
  (holds: (seen: Seen) => boolean) => (seen: Instance<typeof Library>) =>
    seen.props !== undefined && holds(seen as unknown as Seen);

const TALK: Where = { computer: 'ada', id: 'talk' };

const TRIP: Where = { computer: 'ada', id: 'trip' };

const ABROAD: Where = { computer: 'ada', id: 'abroad' };

const ESSAY: Where = { computer: 'ada', id: 'essay' };

const LAKE: Where = { computer: 'studio', id: 'lake' };

const KNOTS: Where = { computer: 'studio', id: 'knots' };

const YOUTUBE = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const SHORT = 'https://youtu.be/dQw4w9WgXcQ';

const ESSAY_LINK = 'https://essays.example.com/on-quiet';

const POST = 'https://example.com/post';

const savedAs = (url: string) => (seen: Seen) =>
  allOf(seen).find((item) => item.url === url && !item.pending) ?? null;

const isReady = (url: string) => (seen: Seen) =>
  savedAs(url)(seen)?.state === 'ready';

const folderOf = (where: Where) => (seen: Seen) =>
  itemAt(seen, where)?.folder ?? null;

const isNext = (where: Where) => (seen: Seen) =>
  itemAt(seen, where)?.next === true;

const opens = (where: Where) => story.send({ _tag: 'ItemOpened', ...where });

const finishes = (where: Where) => story.send({ _tag: 'Finished', ...where });

const goesAway = (computer: string) =>
  Story.control('connect', 'ComputerGoesAway', { computer });

const stopsAnswering = (computer: string) =>
  Story.control('connect', 'ComputerStopsAnswering', { computer });

const failedAt = (where: Where) => (seen: Seen) =>
  itemAt(seen, where)?.unsaved?.change._tag ?? null;

const drafts = (given: Partial<Pick<Draft, 'url' | 'next' | 'folder'>>) => [
  story.send({ _tag: 'AddOpened' }),
  story.send({ _tag: 'Drafted', ...given }),
];

const saves = (...given: Parameters<typeof drafts>) => [
  ...drafts(...given),
  story.send({ _tag: 'SaveAsked' }),
];

const unsaved = {
  _tag: 'Save',
  url: 'https://vimeo.com/33',
  kind: null,
  want: 'ready',
  next: true,
  folder: null,
  link: null,
} as const;

const settled = (seen: Seen) => allOf(seen).length === 6;

const playingIs = (where: Where, minimized: boolean) => (seen: Seen) =>
  playingItemOf(seen)?.id === where.id &&
  playingItemOf(seen)?.computer === where.computer &&
  seen.model.minimized === minimized;

const browsing = [
  story('opens the Vault', {
    about:
      'The mini player stays above the tab bar while the library changes under it.',
    steps: [story.send({ _tag: 'ViewPicked', view: 'vault' })],
    expect: when(
      (seen) => seen.model.view === 'vault' && playingIs(TALK, true)(seen),
    ),
  }),
  story('opens the lake, which takes the talk’s place', {
    about:
      'Only one video plays at a time: opening another replaces the one in the mini player, at the whole screen.',
    steps: [opens(LAKE)],
    expect: when(playingIs(LAKE, false)),
  }),
  story('opens the knots, a bookmark, as the talk plays on', {
    about:
      'A bookmark opens as its own page in the stack, and the video keeps playing in the mini player.',
    steps: [opens(KNOTS)],
    expect: when(
      (seen) => openedOf(seen)?.id === 'knots' && playingIs(TALK, true)(seen),
    ),
  }),
];

const minimizing = [
  story('opens it again from the mini player', {
    about: 'A tap on the mini player gives the video the whole screen again.',
    steps: [story.send({ _tag: 'WatchExpanded' })],
    expect: when(playingIs(TALK, false)),
  }),
  story('closes the mini player', {
    about: 'Swiped down or closed, the mini player stops the video and goes.',
    steps: [story.send({ _tag: 'WatchClosed', ...TALK })],
    expect: when((seen) => seen.model.playing === null),
  }),
  story('browses the library as it plays', { next: browsing }),
];

const playingTroubles = [
  story('Ada-MacBook goes away, and the video can’t be reached', {
    about:
      'The talk is not kept here, so with its Computer away the player says where it is instead of playing.',
    steps: [goesAway('ada')],
    expect: when(
      (seen) =>
        playingIs(TALK, false)(seen) && playingItemOf(seen)?.online === false,
    ),
  }),
  story('deletes it, and the video closes', {
    steps: [
      story.send({
        _tag: 'ItemAsked',
        ...TALK,
        ask: { _tag: 'RemoveAsked' },
      }),
      story.send({ _tag: 'Removed', ...TALK }),
    ],
    expect: when(
      (seen) => seen.model.playing === null && itemAt(seen, TALK) === null,
    ),
  }),
];

const opening = [
  story('opens the talk', {
    about:
      'A video plays at the top of the screen with what is known about it under it, and Connect’s tab bar slides away.',
    steps: [opens(TALK)],
    expect: when(
      (seen) => playingIs(TALK, false)(seen) && openedOf(seen) === null,
    ),
    next: [
      story.child('playing', 'ada:talk', talkStories),
      story('swipes it down to the mini player', {
        about:
          'The video shrinks into a mini player above the tab bar and plays on.',
        steps: [story.send({ _tag: 'WatchMinimized' })],
        expect: when(playingIs(TALK, true)),
        next: minimizing,
      }),
      story('runs into trouble as it plays', { next: playingTroubles }),
    ],
  }),
  story('opens the knots, a bookmark', {
    about: 'A bookmark opens as its own page, over the whole screen.',
    steps: [opens(KNOTS)],
    expect: when(
      (seen) =>
        openedOf(seen)?.kind === 'bookmark' && seen.model.playing === null,
    ),
    next: [story.child('opened', 'studio:knots', bookmarkStories)],
  }),
  story('opens one that has trouble', {
    next: [
      story('opens the trip, which didn’t download', {
        steps: [opens(TRIP)],
        expect: when((seen) => playingItemOf(seen)?.state === 'failed'),
        next: [story.child('playing', 'ada:trip', failedStories)],
      }),
      story('opens a talk in German', {
        steps: [opens(ABROAD)],
        expect: when((seen) => playingItemOf(seen)?.language === 'de'),
        next: [story.child('playing', 'ada:abroad', germanStories)],
      }),
    ],
  }),
];

const finishing = [
  story('is done with the talk, which goes to the Vault, unsorted', {
    steps: [finishes(TALK)],
    expect: when(
      (seen) =>
        insideOf(seen, ':unsorted').some(({ id }) => id === 'talk') &&
        seen.model.notice?.move?.id === 'talk' &&
        filingOf(seen) === null,
    ),
    next: [
      story('moves it to a folder that is new', {
        steps: [
          story.send({ _tag: 'MoveOpened', ...TALK }),
          story.send({ _tag: 'NamingOpened' }),
          story.send({ _tag: 'Moved', ...TALK, folder: 'Talks' }),
        ],
        expect: when(
          (seen) => filingOf(seen) === null && folderOf(TALK)(seen) === 'Talks',
        ),
      }),
      story('moves it to Trips', {
        steps: [
          story.send({ _tag: 'MoveOpened', ...TALK }),
          story.send({ _tag: 'Moved', ...TALK, folder: 'trips' }),
        ],
        expect: when(
          (seen) => filingOf(seen) === null && folderOf(TALK)(seen) === 'Trips',
        ),
        next: [
          story('undoes the move', {
            steps: [story.send({ _tag: 'Undone' })],
            expect: when(
              (seen) => !isNext(TALK)(seen) && folderOf(TALK)(seen) === null,
            ),
          }),
        ],
      }),
      story('undoes it', {
        steps: [story.send({ _tag: 'Undone' })],
        expect: when(isNext(TALK)),
      }),
      story('deletes it, and is asked to be sure', {
        steps: [story.send({ _tag: 'RemoveAsked', ...TALK })],
        expect: when(
          (seen) => filingOf(seen) === null && removingOf(seen)?.id === 'talk',
        ),
        next: [
          story('is sure', {
            steps: [story.send({ _tag: 'Removed', ...TALK })],
            expect: when(
              (seen) =>
                removingOf(seen) === null && itemAt(seen, TALK) === null,
            ),
          }),
          story('keeps it after all', {
            steps: [story.send({ _tag: 'RemoveClosed' })],
            expect: when(
              (seen) =>
                removingOf(seen) === null && itemAt(seen, TALK) !== null,
            ),
          }),
          story('Ada-MacBook stops answering, and it isn’t deleted', {
            steps: [
              stopsAnswering('ada'),
              story.send({ _tag: 'Removed', ...TALK }),
            ],
            expect: when((seen) => failedAt(TALK)(seen) === 'Remove'),
          }),
        ],
      }),
    ],
  }),
  story('is done with the knots, which go back to Hands', {
    steps: [finishes(KNOTS)],
    expect: when(
      (seen) =>
        filingOf(seen) === null &&
        !isNext(KNOTS)(seen) &&
        folderOf(KNOTS)(seen) === 'Hands',
    ),
    next: [
      story('Ada-MacBook stops answering, and the talk stays up next', {
        steps: [stopsAnswering('ada'), finishes(TALK)],
        expect: when(
          (seen) => failedAt(TALK)(seen) === 'Move' && isNext(TALK)(seen),
        ),
      }),
    ],
  }),
  story('is done with the talk as it plays', {
    steps: [opens(TALK)],
    expect: when(playingIs(TALK, false)),
    next: [
      story('presses Done under it', {
        about:
          'Done goes to the Vault and says so; the video stays on screen until it is closed.',
        steps: [
          story.send({ _tag: 'ItemAsked', ...TALK, ask: { _tag: 'Finished' } }),
        ],
        expect: when(
          (seen) =>
            playingIs(TALK, false)(seen) &&
            seen.model.notice?.move?.id === 'talk' &&
            !isNext(TALK)(seen),
        ),
      }),
      story('it plays to its end, and is done by itself', {
        steps: [story.send({ _tag: 'Ended', ...TALK })],
        expect: when(
          (seen) =>
            playingIs(TALK, false)(seen) &&
            seen.model.notice?.move?.id === 'talk' &&
            !isNext(TALK)(seen),
        ),
      }),
    ],
  }),
];

const troubles = [
  story('Ada-MacBook stops answering, and a link isn’t saved', {
    steps: [stopsAnswering('ada'), ...saves({ url: unsaved.url })],
    expect: when(
      (seen) =>
        seen.model.unsaved.length === 1 && savedAs(unsaved.url)(seen) === null,
    ),
    next: [
      story('tries again once Ada-MacBook answers', {
        steps: [
          Story.control('connect', 'ComputerComesBack', { computer: 'ada' }),
          story.send({
            _tag: 'ChangeRetried',
            computer: 'ada',
            change: unsaved,
          }),
        ],
        expect: when(
          (seen) =>
            seen.model.unsaved.length === 0 && isReady(unsaved.url)(seen),
        ),
      }),
    ],
  }),
  story('the web can’t be reached, and a post isn’t read', {
    steps: [
      Story.control('connect', 'WebUnreachable', {}),
      ...saves({ url: POST }),
    ],
    expect: when((seen) => savedAs(POST)(seen)?.state === 'failed'),
  }),
  story('a download takes a while', {
    steps: [
      Story.control('connect', 'DownloadsHold', {}),
      ...saves({ url: SHORT }),
    ],
    expect: when((seen) => savedAs(SHORT)(seen)?.state === 'downloading'),
    next: [
      story('it goes on', {
        steps: [Story.control('connect', 'DownloadsGoOn', {})],
        expect: when(isReady(SHORT)),
      }),
    ],
  }),
];

const adding = [
  story('adds a video, which downloads and gets its short version', {
    steps: saves({ url: 'youtu.be/dQw4w9WgXcQ' }),
    expect: when((seen) => {
      const item = savedAs(SHORT)(seen);
      return item !== null && item.next && isShort(item);
    }),
    next: [
      story('pastes it again', {
        steps: drafts({ url: YOUTUBE }),
        expect: when((seen) => draftedOf(seen)?.already !== null),
      }),
    ],
  }),
  story('adds a post straight to a new folder', {
    steps: saves({ url: POST, next: false, folder: 'Reading' }),
    expect: when(
      (seen) =>
        isReady(POST)(seen) && savedAs(POST)(seen)?.folder === 'Reading',
    ),
  }),
  story('adds a video, to keep just its summary', {
    steps: [
      ...drafts({ url: SHORT }),
      story.send({ _tag: 'Drafted', want: 'summary' }),
      story.send({ _tag: 'SaveAsked' }),
    ],
    expect: when((seen) => {
      const item = savedAs(SHORT)(seen);
      return item?.edit?.state === 'ready' && item.fileUrl === null;
    }),
  }),
  story('runs into trouble', { next: troubles }),
];

const keeping = [
  story('keeps the talk on this device', {
    steps: [story.send({ _tag: 'KeepAsked', ...TALK, version: 'original' })],
    expect: when((seen) => isKept(itemAt(seen, TALK)!)),
    next: [
      story('Ada-MacBook goes away, and the talk still plays', {
        steps: [goesAway('ada'), opens(TALK)],
        expect: when(
          (seen) =>
            playingItemOf(seen)?.online === false &&
            !isAway(playingItemOf(seen)!),
        ),
        next: [story.child('playing', 'ada:talk', keptStories)],
      }),
      story('the kept file is lost while Ada-MacBook is away', {
        steps: [
          Story.control('device', 'KeptVideosAreLost', {}),
          goesAway('ada'),
          opens(TALK),
        ],
        expect: when((seen) => playingItemOf(seen)?.id === 'talk'),
        next: [story.child('playing', 'ada:talk', lostStories)],
      }),
      story('removes it from this device', {
        steps: [story.send({ _tag: 'CopiesRemoved', ...TALK })],
        expect: when((seen) => !isKept(itemAt(seen, TALK)!)),
      }),
    ],
  }),
  story('wants the talk shortened, from its row', {
    steps: [story.send({ _tag: 'WantPicked', ...TALK, want: 'ready' })],
    expect: when((seen) => {
      const item = itemAt(seen, TALK);
      return item !== null && isShort(item) && item.trimmedUrl !== null;
    }),
    next: [
      story('keeps the short version on this device', {
        steps: [story.send({ _tag: 'KeepAsked', ...TALK, version: 'trimmed' })],
        expect: when((seen) => {
          const item = itemAt(seen, TALK);
          return item?.trimmedCopy?.state === 'kept' && item.copy === null;
        }),
      }),
    ],
  }),
  story('the talk is to be just a summary, but Ada-MacBook doesn’t answer', {
    steps: [
      stopsAnswering('ada'),
      story.send({ _tag: 'WantPicked', ...TALK, want: 'summary' }),
    ],
    expect: when(
      (seen) =>
        failedAt(TALK)(seen) === 'Want' &&
        itemAt(seen, TALK)?.want !== 'summary',
    ),
  }),
  story('this device is full, and the talk isn’t kept', {
    steps: [
      Story.control('device', 'StorageIsFull', {}),
      story.send({ _tag: 'KeepAsked', ...TALK, version: 'original' }),
    ],
    expect: when(
      (seen) => failedAt(TALK)(seen) === 'Keep' && !isKept(itemAt(seen, TALK)!),
    ),
  }),
  story('keeps the knots to read on this device', {
    steps: [story.send({ _tag: 'KeepAsked', ...KNOTS, version: null })],
    expect: when((seen) => isKept(itemAt(seen, KNOTS)!)),
    next: [
      story('Studio goes away, and the knots can still be read', {
        steps: [goesAway('studio'), opens(KNOTS)],
        expect: when(
          (seen) =>
            openedOf(seen)?.online === false && !isAway(openedOf(seen)!),
        ),
        next: [story.child('opened', 'studio:knots', keptNotesStories)],
      }),
    ],
  }),
  story('Studio goes away, and its video stays, dimmed', {
    steps: [goesAway('studio')],
    expect: when((seen) => isAway(itemAt(seen, LAKE)!)),
  }),
];

const essay = [
  story('puts the essay in Up next', {
    steps: [story.send({ _tag: 'NextPicked', ...ESSAY })],
    expect: when(
      (seen) => isNext(ESSAY)(seen) && folderOf(ESSAY)(seen) === 'Trips',
    ),
  }),
  story('moves the essay to a new folder', {
    steps: [story.send({ _tag: 'Moved', ...ESSAY, folder: 'Essays' })],
    expect: when((seen) => folderOf(ESSAY)(seen) === 'Essays'),
  }),
];

const sorting = [
  story('opens the Vault', {
    steps: [story.send({ _tag: 'ViewPicked', view: 'vault' })],
    expect: when((seen) => foldersOf(seen).join() === 'Hands,Trips'),
    next: [
      story('opens Trips, which holds both Computers’ items', {
        steps: [story.send({ _tag: 'PlacePicked', place: 'Trips' })],
        expect: when((seen) => insideOf(seen, 'Trips').length === 2),
        next: [
          story(
            'Studio stops answering, and it is renamed only on Ada-MacBook',
            {
              steps: [
                stopsAnswering('studio'),
                story.send({
                  _tag: 'FolderRenamed',
                  from: 'Trips',
                  to: 'Away',
                }),
              ],
              expect: when(
                (seen) =>
                  folderOf(ESSAY)(seen) === 'Away' &&
                  folderOf(LAKE)(seen) === 'trips' &&
                  unsavedRenamesOf(seen).length === 1,
              ),
            },
          ),
          story('renames it on both', {
            steps: [
              story.send({ _tag: 'FolderRenamed', from: 'Trips', to: 'Away' }),
            ],
            expect: when(
              (seen) =>
                folderOf(ESSAY)(seen) === 'Away' &&
                folderOf(LAKE)(seen) === 'Away',
            ),
          }),
          story('takes the essay', { next: essay }),
        ],
      }),
    ],
  }),
  story('searches for “lake”', {
    steps: [story.send({ _tag: 'Searched', query: 'lake' })],
    expect: when(
      (seen) =>
        foundOf(seen)
          .map(({ id }) => id)
          .join() === 'lake',
    ),
  }),
  story('shows only Studio', {
    steps: [story.send({ _tag: 'ComputerPicked', computer: 'studio' })],
    expect: when(
      (seen) =>
        hereOf(seen).length === 2 &&
        nextOf(seen)
          .map(({ id }) => id)
          .join() === 'knots',
    ),
  }),
];

export const stories = [
  story('Opens Library', {
    expect: when(settled),
    next: [
      story('looks at what is up next', {
        expect: when((seen) => nextOf(seen).length === 3),
        next: [
          story('picks one to watch', { next: opening }),
          story('finishes one', { next: finishing }),
          story('keeps one', { next: keeping }),
        ],
      }),
      story('adds something', {
        steps: [story.send({ _tag: 'AddOpened' })],
        expect: when((seen) => seen.model.draft?.next === true),
        next: adding,
      }),
      story('looks for something', { next: sorting }),
    ],
  }),
  story('Opens Library from a link to save', {
    steps: [Story.control('address', 'OpenedWithLink', { url: POST })],
    expect: when((seen) => seen.model.draft?.url === POST),
    next: [
      story('saves it on Studio, and opens it', {
        steps: [
          story.send({ _tag: 'Drafted', computer: 'studio' }),
          story.send({ _tag: 'SaveAsked' }),
        ],
        expect: when((seen) => savedAs(POST)(seen)?.computer === 'studio'),
      }),
      story('does not save it', {
        steps: [story.send({ _tag: 'AddClosed' })],
        expect: when(
          (seen) => seen.model.draft === null && savedAs(POST)(seen) === null,
        ),
      }),
    ],
  }),
  story('Opens Library as a link is shared from another app on the phone', {
    steps: [Story.control('connect', 'LinkShared', { url: YOUTUBE })],
    expect: when(
      (seen) =>
        seen.model.shared.length === 0 &&
        savedAs(YOUTUBE)(seen)?.next === true &&
        seen.model.notice?.change?.url === YOUTUBE,
    ),
    next: [
      story('changes what is kept of it', {
        steps: [
          story.send({
            _tag: 'ChoosingOpened',
            computer: 'ada',
            url: YOUTUBE,
          }),
        ],
        expect: when((seen) => choosingOf(seen)?.url === YOUTUBE),
      }),
    ],
  }),
  story('Opens Library as a link it has already is shared', {
    steps: [Story.control('connect', 'LinkShared', { url: ESSAY_LINK })],
    expect: when(
      (seen) =>
        seen.model.shared.length === 0 &&
        isNext(ESSAY)(seen) &&
        allOf(seen).length === 6,
    ),
  }),
  story('Opens Library where nothing is saved yet', {
    steps: [
      Story.control('connect', 'ComputerComesBack', { computer: 'nas' }),
      Story.control('connect', 'PluginTurnedOff', { computer: 'ada' }),
      Story.control('connect', 'PluginTurnedOff', { computer: 'studio' }),
    ],
    expect: when((seen) => heardOf(seen) && allOf(seen).length === 0),
  }),
  story('Opens Library, and this phone goes offline', {
    expect: when(settled),
    next: [
      story('it still shows what every Computer keeps', {
        steps: [Story.control('connect', 'PhoneGoesOffline', {})],
        expect: when(
          (seen) => settled(seen) && allOf(seen).every(({ online }) => !online),
        ),
      }),
    ],
  }),
];
