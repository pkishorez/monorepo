import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { stories as pluginsStories } from '../children/actor-plugins/stories/index.ts';
import {
  checkingStories as deviceChecking,
  stories as deviceStories,
} from '../children/actor-this-device/stories/index.ts';
import { Settings } from '../index.ts';

const story = Story.for(Settings);

type Seen = Instance<typeof Settings>;

type Chosen = 'apps' | 'account' | 'device';

const section = (chosen: Chosen) =>
  story.send({ _tag: 'SectionChosen', section: chosen });

const showing = (chosen: Chosen) => (settings: Seen) =>
  settings.model.section === chosen;

export const stories = [
  story('shows its apps', {
    expect: showing('apps'),
    next: [story.child('plugins', pluginsStories)],
  }),
  story('shows the Account', {
    steps: [section('account')],
    expect: showing('account'),
    next: [
      story('shows this device', {
        steps: [section('device')],
        expect: showing('device'),
        next: [story.child('thisDevice', deviceStories)],
      }),
    ],
  }),
];

export const checkingStories = [
  story('shows this device', {
    steps: [section('device')],
    expect: (settings) =>
      settings.children.thisDevice.children.version._tag === 'Checking',
    next: [story.child('thisDevice', deviceChecking)],
  }),
];
