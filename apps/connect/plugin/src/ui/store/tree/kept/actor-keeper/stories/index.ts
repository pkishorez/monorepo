import { Story } from '@kestack/kabuki/fake';
import {
  askedStories,
  blockedStories,
  leftStories,
  slowComputerStories,
  slowStorageStories,
} from '../children/actor-copy/stories/index.js';
import { Keeper } from '../index.js';

const story = Story.for(Keeper);

const asks = story.send({ _tag: 'KeepAsked', key: 'talk' });

const control = (name: string) => Story.control('disk', name, {});

const asked = (name: string, copy: ReturnType<typeof story.child>) =>
  story(name, {
    steps: [asks],
    expect: (keeper) => keeper.model.files.length === 1,
    next: [copy],
  });

export const keeperStories = [
  story('Opens a Computer’s files', {
    expect: (keeper) => keeper.state._tag === 'Ready',
    next: [
      asked(
        'asks to keep the talk',
        story.child('copies', 'talk', askedStories),
      ),
      story('drops the talk', {
        steps: [asks, story.send({ _tag: 'DropAsked', key: 'talk' })],
        expect: (keeper) =>
          keeper.model.files.length === 0 && keeper.model.clearing.length === 0,
      }),
    ],
  }),
  story('Opens a Computer’s files while the device is slow to read', {
    steps: [control('StorageSlows')],
    expect: (keeper) => keeper.state._tag === 'Scanning',
    next: [
      story('the device reads', {
        steps: [control('StorageAnswers')],
        expect: (keeper) => keeper.state._tag === 'Ready',
        next: [
          story('the device slows down again', {
            steps: [control('StorageSlows')],
            expect: (keeper) => keeper.state._tag === 'Ready',
            next: [
              asked(
                'asks to keep the talk',
                story.child('copies', 'talk', slowStorageStories),
              ),
            ],
          }),
        ],
      }),
    ],
  }),
  story('Opens a Computer’s files where the browser can’t keep files', {
    steps: [control('StorageBlocked')],
    expect: (keeper) => keeper.state._tag === 'Ready',
    next: [
      asked(
        'asks to keep the talk',
        story.child('copies', 'talk', blockedStories),
      ),
    ],
  }),
  story('Opens a Computer’s files while the Computer is slow', {
    steps: [control('ComputerSlows')],
    expect: (keeper) => keeper.state._tag === 'Ready',
    next: [
      asked(
        'asks to keep the talk',
        story.child('copies', 'talk', slowComputerStories),
      ),
    ],
  }),
  story('Opens offline after a keep was left over', {
    steps: [control('PageClosedMidKeep'), control('GoesOffline')],
    expect: (keeper) =>
      keeper.state._tag === 'Ready' && keeper.model.files.length === 1,
    next: [story.child('copies', 'talk', leftStories)],
  }),
];
