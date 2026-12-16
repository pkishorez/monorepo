import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { chatOf, chipOf, heldOf, linesOf, runningOf } from '../index.js';

const { Chat } = chatOf({ actions: [], cards: new Map() });

type Seen = Instance<typeof Chat>;

const story = Story.for(Chat);

const control = (name: string) => Story.control('connect', name, {});

const seen = (chat: Seen) => chat as unknown as Parameters<typeof chipOf>[0];

const holds = (action: string) => (chat: Seen) =>
  heldOf(seen(chat)).some((held) => held.action === action);

const streamed = (chat: Seen) =>
  linesOf(seen(chat)).some(
    (line) => line._tag === 'Reply' && line.text.split(' ').length > 3,
  );

const said = (chat: Seen) =>
  linesOf(seen(chat)).some((line) => line._tag === 'Said');

const unreached = (chat: Seen) =>
  linesOf(seen(chat)).some((line) => line.key === 'unreached');

const answered =
  (approval: string, answer: 'approved' | 'declined') => (chat: Seen) =>
    linesOf(seen(chat)).some(
      (line) =>
        line._tag === 'Held' &&
        line.approval === approval &&
        line.answer === answer,
    );

const closing = (approval: string) => (chat: Seen) =>
  chat.state._tag === 'Closing' && chat.state.approval === approval;

const refused = (chat: Seen) =>
  linesOf(seen(chat)).some((line) => line._tag === 'Failed');

const FIRST = 'approval-2';

const SECOND = 'approval-5';

const OPUS = {
  provider: 'claude',
  model: 'claude-opus-4-5',
  effort: 'high',
} as const;

const ASKED = 'What can you do here?';

// @internal
export const chatStories = [
  story('asks what it can do', {
    steps: [story.send({ _tag: 'Sent', text: ASKED })],
    expect: (chat) =>
      chat.state._tag === 'Idle' && streamed(chat) && holds('mark_read')(chat),
    next: [
      story('approves marking the book read', {
        steps: [
          story.send({ _tag: 'Answered', approval: FIRST, approve: true }),
        ],
        expect: (chat) =>
          answered(FIRST, 'approved')(chat) && closing(FIRST)(chat),
      }),
      story('declines it', {
        steps: [
          story.send({ _tag: 'Answered', approval: FIRST, approve: false }),
        ],
        expect: (chat) =>
          answered(FIRST, 'declined')(chat) &&
          chat.model.open &&
          !runningOf(seen(chat)),
        next: [
          story('asks for something else', {
            steps: [story.send({ _tag: 'Sent', text: 'Tidy the shelf' })],
            expect: holds('remove_book'),
            next: [
              story('removes the book, which is not there', {
                steps: [
                  story.send({
                    _tag: 'Answered',
                    approval: SECOND,
                    approve: true,
                  }),
                ],
                expect: (chat) =>
                  answered(SECOND, 'approved')(chat) &&
                  chat.model.open &&
                  chat.state._tag !== 'Closing',
              }),
            ],
          }),
          story('closes it, goes offline and opens it again', {
            steps: [
              story.send({ _tag: 'Closed' }),
              control('PhoneGoesOffline'),
              story.send({ _tag: 'Opened' }),
            ],
            expect: (chat) =>
              chat.model.open &&
              said(chat) &&
              streamed(chat) &&
              unreached(chat) &&
              chipOf(seen(chat)) !== null,
          }),
        ],
      }),
      story('opens a Chat that is gone', {
        steps: [
          story.send({ _tag: 'ChatPicked', computer: 'ada', chat: 'gone' }),
        ],
        expect: refused,
        next: [
          story('starts a new Chat', {
            steps: [story.send({ _tag: 'NewChatAsked' })],
            expect: (chat) =>
              chat.state._tag === 'Idle' &&
              chat.model.current === null &&
              !refused(chat),
          }),
        ],
      }),
    ],
  }),
  story('gives it the whole page', {
    steps: [story.send({ _tag: 'Resized', full: true })],
    expect: (chat) => chat.model.open && chat.model.full,
    next: [
      story('picks Opus', {
        steps: [
          story.send({ _tag: 'ModelPicked', computer: 'ada', model: OPUS }),
        ],
        expect: (chat) => chipOf(seen(chat))?.model === OPUS.model,
      }),
      story('closes it', {
        steps: [story.send({ _tag: 'Closed' })],
        expect: (chat) => !chat.model.open,
      }),
    ],
  }),
  story('asks, and the phone goes offline while it answers', {
    steps: [
      story.send({ _tag: 'Sent', text: ASKED }),
      control('PhoneGoesOffline'),
    ],
    expect: (chat) => said(chat) && unreached(chat),
    next: [
      story('the phone is back online', {
        steps: [control('ConnectAnswers')],
        expect: (chat) => !unreached(chat) && holds('mark_read')(chat),
      }),
    ],
  }),
];

// @internal
export const offlineChatStories = [
  story('asks what it can do', {
    steps: [story.send({ _tag: 'Sent', text: ASKED })],
    expect: (chat) => chat.state._tag === 'Refused' && refused(chat),
  }),
];
