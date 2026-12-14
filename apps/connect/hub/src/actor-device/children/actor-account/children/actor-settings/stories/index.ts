import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { stories as computerListStories } from '../children/actor-computer-list/stories/index.ts';
import { stories as pluginsStories } from '../children/actor-plugins/stories/index.ts';
import {
  checkingStories as deviceChecking,
  stories as deviceStories,
} from '../children/actor-this-device/stories/index.ts';
import { Settings } from '../index.ts';
import type { Place } from '../logic/shared/index.ts';

const story = Story.for(Settings);

type Seen = Instance<typeof Settings>;

const choose = (place: Place) => story.send({ _tag: 'PlaceChosen', place });

const showing = (place: Place | null) => (settings: Seen) =>
  settings.model.place === place;

export const stories = [
  story('shows the list of places', { expect: showing(null) }),
  story('opens Computers', {
    steps: [choose('computers')],
    expect: showing('computers'),
    next: [story.child('computerList', computerListStories)],
  }),
  story('opens Apps', {
    steps: [choose('apps')],
    expect: showing('apps'),
    next: [story.child('plugins', pluginsStories)],
  }),
  story('opens the Account', {
    steps: [choose('account')],
    expect: showing('account'),
    next: [
      story('goes back to the places', {
        steps: [story.send({ _tag: 'PlaceLeft' })],
        expect: showing(null),
      }),
    ],
  }),
  story('opens This device', {
    steps: [choose('device')],
    expect: showing('device'),
    next: [story.child('thisDevice', deviceStories)],
  }),
];

export const checkingStories = [
  story('opens This device', {
    steps: [choose('device')],
    expect: (settings) =>
      settings.children.thisDevice.children.version._tag === 'Checking',
    next: [story.child('thisDevice', deviceChecking)],
  }),
];
