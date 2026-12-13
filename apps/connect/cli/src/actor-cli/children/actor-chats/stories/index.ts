import { Story } from '@kestack/kabuki/fake';
import {
  cutShortStories as cutShortChat,
  freshStories as freshChat,
} from '../children/actor-chat/stories/index.js';
import { Chats } from '../index.js';

const story = Story.for(Chats);

const KEY = 'todos/c1';

const asks = story.send({
  _tag: 'ChatAsked',
  plugin: 'todos',
  chat: 'c1',
  fresh: {
    computer: 'computer-1',
    target: 'computer-1',
    model: { provider: 'claude', model: 'claude-small' },
    skill: null,
    at: 1_000,
  },
});

export const readyStories = [
  story('holds no Chat yet', {
    expect: (chats) =>
      chats._tag === 'Ready' && Object.keys(chats.model.chats).length === 0,
    next: [
      story('is asked for a new Chat on todos', {
        steps: [asks],
        expect: (chats) => chats.model.chats[KEY]?.status === 'done',
        next: [story.child('chats', KEY, freshChat)],
      }),
    ],
  }),
];

export const cutShortStories = [
  story('wakes the Chat a restart cut short', {
    expect: (chats) => chats._tag === 'Ready' && KEY in chats.model.chats,
    next: [story.child('chats', KEY, cutShortChat)],
  }),
];

export const recoveringStories = [
  story('waits for chats.db', {
    expect: (chats) => chats._tag === 'Recovering',
    next: [
      story('the disk answers', {
        steps: [Story.control('chats', 'DiskAnswered', {})],
        expect: (chats) => chats._tag === 'Ready',
      }),
    ],
  }),
];
