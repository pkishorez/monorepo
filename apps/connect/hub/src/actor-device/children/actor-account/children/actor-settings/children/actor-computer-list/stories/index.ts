import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import {
  firstRunStories,
  heldStories,
  offlineStories,
  stories as pageStories,
  tooOldStories,
  unreachableStories,
} from '../children/actor-computer-page/stories/index.ts';
import { ComputerList } from '../index.ts';
import { computerRowsOf } from '../logic/shared/index.ts';

const story = Story.for(ComputerList);

type Seen = Instance<typeof ComputerList>;

const MACBOOK = 'ada-macbook';

const MAC_MINI = 'ada-mac-mini';

const BUILD_BOX = 'build-box';

const namesOf = ({ model, props }: Seen) =>
  props === undefined
    ? ''
    : computerRowsOf({ model, props })
        .map(({ id }) => id)
        .join();

const inOrder =
  (...ids: ReadonlyArray<string>) =>
  (list: Seen) =>
    namesOf(list) === ids.join();

const open = (computer: string) =>
  story.send({ _tag: 'ComputerOpened', computer });

const opened = (computer: string) => (list: Seen) =>
  list.model.opened === computer && list.children.computer.length === 1;

const agents = (control: string, payload: Record<string, unknown>) =>
  Story.control('agents', control, payload);

export const stories = [
  story('shows the Computers in order', {
    expect: inOrder(MACBOOK, MAC_MINI, BUILD_BOX),
    next: [
      story('drags Build-box to the top', {
        steps: [
          story.send({
            _tag: 'Reordered',
            computers: [BUILD_BOX, MACBOOK, MAC_MINI],
          }),
        ],
        expect: (list) =>
          inOrder(BUILD_BOX, MACBOOK, MAC_MINI)(list) &&
          list.model.failed === null,
      }),
      story('opens the MacBook', {
        steps: [open(MACBOOK)],
        expect: opened(MACBOOK),
        next: [
          story.child('computer', MACBOOK, pageStories),
          story('goes back to the list', {
            steps: [story.send({ _tag: 'ComputerClosed' })],
            expect: (list) => list.children.computer.length === 0,
          }),
        ],
      }),
      story('opens Build-box, which is offline', {
        steps: [open(BUILD_BOX)],
        expect: opened(BUILD_BOX),
        next: [story.child('computer', BUILD_BOX, offlineStories)],
      }),
      story('opens the MacBook the first time ke-connect runs there', {
        steps: [
          agents('RunsFirstTime', { computer: 'Ada-MacBook' }),
          open(MACBOOK),
        ],
        expect: opened(MACBOOK),
        next: [story.child('computer', MACBOOK, firstRunStories)],
      }),
      story('opens the MacBook, whose ke-connect is too old for agents', {
        steps: [
          agents('InstallConnect', { computer: 'Ada-MacBook', connect: 'old' }),
          open(MACBOOK),
        ],
        expect: opened(MACBOOK),
        next: [story.child('computer', MACBOOK, tooOldStories)],
      }),
      story('opens the MacBook while the line to it is down', {
        steps: [agents('SetPace', { pace: 'failing' }), open(MACBOOK)],
        expect: opened(MACBOOK),
        next: [story.child('computer', MACBOOK, unreachableStories)],
      }),
      story('opens the MacBook while it is slow to answer', {
        steps: [agents('SetPace', { pace: 'held' }), open(MACBOOK)],
        expect: opened(MACBOOK),
        next: [story.child('computer', MACBOOK, heldStories)],
      }),
    ],
  }),
];
