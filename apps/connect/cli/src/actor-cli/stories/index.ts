import { Schema } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import {
  readyStories as readyAgents,
  recoveringStories as recoveringAgents,
} from '../children/actor-agents/stories/index.js';
import {
  cutShortStories as cutShortChats,
  readyStories as readyChats,
  recoveringStories as recoveringChats,
} from '../children/actor-chats/stories/index.js';
import {
  recoveringStories as recoveringPlugins,
  runningStories as runningPlugins,
} from '../children/actor-plugins/stories/index.js';
import { Cli } from '../index.js';

const story = Story.for(Cli);

const SignInSeen = Schema.Struct({ asking: Schema.Boolean });

const asking = (world: Readonly<Record<string, unknown>>) =>
  Schema.decodeUnknownSync(SignInSeen)(world['signIn']).asking;

const approves = Story.control('signIn', 'Approve', {
  email: 'ada@kestack.test',
});

export const openings = [
  story('Opens Connect for the first time', {
    expect: (cli, world) => cli._tag === 'SigningIn' && asking(world),
    next: [
      story.child('agents', readyAgents),
      story('approves the sign-in as Ada', {
        steps: [approves],
        expect: (cli) => cli._tag === 'SignedIn',
        next: [
          story.child('plugins', runningPlugins),
          story.child('chats', readyChats),
          story('taps Update in the Hub while Cloud has a newer Connect', {
            about:
              'Once the update call has answered, the CLI stops cleanly and exits with 75, so its launcher starts the newest Connect.',
            steps: [story.send({ _tag: 'UpdateAsked' })],
            expect: (cli) =>
              cli._tag === 'Stopped' && cli.state.why._tag === 'Updating',
          }),
        ],
      }),
    ],
  }),
  story('Opens Connect while its disk is slow', {
    steps: [Story.control('store', 'DiskSlows', {})],
    expect: (cli, world) => cli._tag === 'SigningIn' && asking(world),
    next: [
      story.child('agents', recoveringAgents),
      story('approves the sign-in as Ada', {
        steps: [approves],
        expect: (cli) => cli._tag === 'SignedIn',
        next: [story.child('plugins', recoveringPlugins)],
      }),
    ],
  }),
  story('Opens Connect after a restart cut a Chat short', {
    steps: [
      Story.control('chats', 'TurnCutShort', {
        plugin: 'todos',
        chat: 'c1',
        text: 'list my todos',
      }),
    ],
    expect: (cli) => cli._tag === 'SigningIn',
    next: [
      story('approves the sign-in as Ada', {
        steps: [approves],
        expect: (cli) => cli._tag === 'SignedIn',
        next: [story.child('chats', cutShortChats)],
      }),
    ],
  }),
  story('Opens Connect while chats.db is slow', {
    steps: [Story.control('chats', 'DiskSlowed', {})],
    expect: (cli) => cli._tag === 'SigningIn',
    next: [
      story('approves the sign-in as Ada', {
        steps: [approves],
        expect: (cli) => cli._tag === 'SignedIn',
        next: [story.child('chats', recoveringChats)],
      }),
    ],
  }),
];
