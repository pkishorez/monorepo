import { Story } from '@kestack/kabuki/fake';
import { Chat } from '../index.js';

const story = Story.for(Chat);

const AT = 1_000;

const prompts = (text: string, nonce: string) =>
  story.send({
    _tag: 'Prompted',
    text,
    model: null,
    credential: null,
    nonce,
    at: AT,
  });

const cancels = story.send({ _tag: 'CancelAsked', at: AT });

const ended = story.send({
  _tag: 'Streamed',
  event: {
    kind: 'agent',
    at: 0,
    data: JSON.stringify({
      v: 1,
      harness: 'claude',
      session: 'claude-session-1',
      at: 0,
      event: { _tag: 'Ended', status: 'completed', text: '', native: null },
    }),
  },
  session: null,
  usage: null,
  ending: { status: 'completed', error: null },
});

const slows = Story.control('chats', 'DiskSlowed', {});

const answers = Story.control('chats', 'DiskAnswered', {});

export const freshStories = [
  story('opens a new Chat', {
    expect: (chat) => chat._tag === 'Idle' && chat.model.kept !== null,
    next: [
      story('is asked to list the todos', {
        steps: [prompts('list my todos', 'n1')],
        expect: (chat) =>
          chat._tag === 'Idle' &&
          chat.model.turns === 1 &&
          chat.model.next === null,
      }),
      story('is asked to delete a todo', {
        about:
          'delete_items is a danger tool: the Door holds the call and the turn ends Waiting for an answer.',
        steps: [prompts('call delete_items {"ids":[1]}', 'n1')],
        expect: (chat) =>
          chat._tag === 'Waiting' &&
          chat.model.approvals.some((each) => each.state === 'waiting'),
        next: [
          story('is cancelled while it waits', {
            steps: [cancels],
            expect: (chat) =>
              chat._tag === 'Idle' &&
              chat.model.approvals.every((each) => each.state === 'declined'),
          }),
        ],
      }),
      story('is asked after claude was removed', {
        steps: [
          Story.control('agents', 'ProviderRemoved', { provider: 'claude' }),
          prompts('list my todos', 'n1'),
        ],
        expect: (chat) => chat._tag === 'Failed' && chat.model.next === null,
        next: [
          story('is asked again once claude is back', {
            steps: [
              Story.control('agents', 'ProviderInstalled', {
                provider: 'claude',
              }),
              prompts('try again', 'n2'),
            ],
            expect: (chat) => chat._tag === 'Idle' && chat.model.turns === 2,
          }),
        ],
      }),
      story('is asked while chats.db is slow', {
        about:
          'The turn waits on the Plugin folder chats.db hands out, so it stays Running until the disk answers.',
        steps: [slows, prompts('list my todos', 'n1')],
        expect: (chat) =>
          chat._tag === 'Running' &&
          chat.state.ending === null &&
          chat.model.turns === 1,
        next: [
          story('is cancelled while it runs', {
            steps: [cancels],
            expect: (chat) => chat._tag === 'Idle' && chat.model.turns === 1,
          }),
          story('hears the agent end its turn', {
            about:
              'Stands in for the last event of a turn: the agent has ended, the turn has not yet told the Chat.',
            steps: [ended],
            expect: (chat) =>
              chat._tag === 'Running' && chat.state.ending !== null,
            next: [
              story('is sent a message while it ends', {
                about:
                  'Nothing is lost between the agent ending and the turn ending: the message waits for a turn of its own.',
                steps: [prompts('and the done ones', 'n2')],
                expect: (chat) =>
                  chat._tag === 'Running' &&
                  chat.model.next === 'and the done ones' &&
                  chat.model.acks['n2']?.before === 1,
                next: [
                  story('the disk answers', {
                    steps: [answers],
                    expect: (chat) =>
                      chat._tag === 'Idle' &&
                      chat.model.turns === 2 &&
                      chat.model.next === null,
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

export const cutShortStories = [
  story('resumes the turn a restart cut short', {
    about:
      'ke-connect stopped while this Chat was Running: its waiting message starts the turn again.',
    expect: (chat) =>
      chat._tag === 'Idle' &&
      chat.model.turns === 1 &&
      chat.model.next === null,
  }),
];
