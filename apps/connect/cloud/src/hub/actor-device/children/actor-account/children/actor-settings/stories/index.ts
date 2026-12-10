import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import {
  stories as mcpStories,
  unreachableStories as mcpUnreachable,
} from '../children/actor-mcp/stories/index.ts';
import { stories as pluginsStories } from '../children/actor-plugins/stories/index.ts';
import {
  checkingStories as versionChecking,
  stories as versionStories,
} from '../children/actor-version/stories/index.ts';
import { Settings } from '../index.ts';

const story = Story.for(Settings);

type Seen = Instance<typeof Settings>;

const section = (chosen: 'apps' | 'mcp' | 'account') =>
  story.send({ _tag: 'SectionChosen', section: chosen });

const showing = (chosen: 'apps' | 'mcp' | 'account') => (settings: Seen) =>
  settings.model.section === chosen;

export const stories = [
  story('shows its apps', {
    expect: showing('apps'),
    next: [story.child('plugins', pluginsStories)],
  }),
  story('shows MCP', {
    steps: [section('mcp')],
    expect: (settings) =>
      showing('mcp')(settings) && settings.children.mcp?._tag === 'Listed',
    next: [
      story.child('mcp', mcpStories),
      story('shows its apps, then MCP again', {
        steps: [section('apps'), section('mcp')],
        expect: (settings) => settings.children.mcp?._tag === 'Listed',
      }),
    ],
  }),
  story('shows the Account', {
    steps: [section('account')],
    expect: showing('account'),
    next: [story.child('version', versionStories)],
  }),
];

export const unreachableStories = [
  story('shows MCP', {
    steps: [section('mcp')],
    expect: (settings) => settings.children.mcp?._tag === 'Unreachable',
    next: [story.child('mcp', mcpUnreachable)],
  }),
];

export const checkingStories = [
  story('shows the Account', {
    steps: [section('account')],
    expect: (settings) => settings.children.version._tag === 'Checking',
    next: [story.child('version', versionChecking)],
  }),
];
