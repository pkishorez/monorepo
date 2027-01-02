import { View } from '@kestack/kabuki/react';
import {
  AddAskedApp,
  AnswerAsk,
  DecideAsk,
} from '../../../../../../../replica/index.ts';
import { onComputer, stopChat, there } from '../../../../shared/index.ts';
import { talk } from './effects.ts';
import { AsksShape } from './shape.ts';
import {
  askNow,
  isOver,
  isRecording,
  replyNow,
  sayable,
  withPicked,
  withShown,
  withText,
  withWords,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const STILL = { _tag: 'Still' } as const;

const CHANGED = {
  done: () => ({ _tag: 'Changed' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'NotChanged', why: message }) as const,
};

export const Asks = AsksShape.build({
  init: () => ({
    model: { drafts: {}, small: null, refused: null },
    state: STILL,
  }),
  workers: {
    talk: {
      each: (self) =>
        'talkId' in self.state && isRecording(self) ? [self.state.talkId] : [],
      run: talk,
    },
    leave: {
      while: isOver,
      run: (self) => self.send({ _tag: 'TalkEnded' }),
    },
  },
  on: {
    SizeTurned: ({ askId, isSmall }) => ({
      model: { small: isSmall ? askId : null },
    }),
    Changed: () => ({}),
    NotChanged: ({ why }) => ({ model: { refused: why } }),
  },
  states: {
    Still: {
      on: {
        QuestionShown: (which, { model }) => ({
          model: { drafts: withShown(model.drafts, which) },
        }),
        Picked: (picked, self) => ({
          model: { drafts: withPicked(self, picked) },
        }),
        Typed: ({ text, ...which }, self) => ({
          model: { drafts: withText(self, which, text) },
        }),
        AnswerAsked: ({ askId }, self) => {
          const ask = askNow(self);
          return ask?._tag !== 'Question' || ask.askId !== askId
            ? {}
            : {
                model: { refused: null },
                command: AnswerAsk.run(
                  {
                    ...onComputer(self.props),
                    chatId: self.props.chatId,
                    askId,
                    reply: replyNow(self),
                  },
                  { done: CHANGED.done, failed: CHANGED.done },
                ),
              };
        },
        DecideAsked: ({ askId, isYes }, self) => {
          const ask = askNow(self);
          if (ask === null || ask._tag === 'Question' || ask.askId !== askId)
            return {};
          const which = { chatId: self.props.chatId, askId };
          const model = { refused: null };
          if (!isYes || ask._tag !== 'AddApp')
            return {
              model,
              command: DecideAsk.run(
                { ...onComputer(self.props), ...which, isYes },
                CHANGED,
              ),
            };
          const at = there(self.props);
          if (at === null) return {};
          const { app, folder, isNew } = ask;
          return {
            model,
            command: AddAskedApp.run(
              { ...at, ...which, app, folder, isNew },
              CHANGED,
            ),
          };
        },
        StopAsked: (_, { props }) => {
          const at = there(props);
          return at === null
            ? {}
            : {
                model: { refused: null },
                state: { _tag: 'Stopping' },
                command: stopChat({
                  address: at.address,
                  key: at.key,
                  chatId: props.chatId,
                }),
              };
        },
        TalkAsked: ({ talkId, ...which }, self) =>
          sayable(self, which)
            ? {
                model: { refused: null },
                state: { ...which, _tag: 'Starting', talkId },
              }
            : {},
      },
    },
    Starting: {
      on: {
        MicrophoneStarted: (_, { state }) => ({
          state: {
            ...state,
            _tag: 'Talking',
            words: [],
            draft: [],
            preparing: null,
          },
        }),
        AcceptAsked: () => ({ state: STILL }),
        DropAsked: () => ({ state: STILL }),
        MicrophoneTaken: () => ({ state: STILL }),
        TalkEnded: () => ({ state: STILL }),
        NotHeard: ({ why }) => ({ model: { refused: why }, state: STILL }),
      },
    },
    Talking: {
      on: {
        Heard: (heard, { state: { askId, itemId, talkId } }) => ({
          state: { ...heard, _tag: 'Talking', askId, itemId, talkId },
        }),
        AcceptAsked: (_, { state: { preparing: _preparing, ...said } }) => ({
          state: { ...said, _tag: 'Finishing' },
        }),
        MicrophoneTaken: (
          _,
          { state: { preparing: _preparing, ...said } },
        ) => ({
          state: { ...said, _tag: 'Finishing' },
        }),
        TalkEnded: (_, { state: { preparing: _preparing, ...said } }) => ({
          state: { ...said, _tag: 'Finishing' },
        }),
        DropAsked: () => ({ state: STILL }),
        Written: ({ words }, self) => ({
          model: { drafts: withWords(self, words) },
          state: STILL,
        }),
        NotWritten: ({ why, words }, self) => ({
          model: { drafts: withWords(self, words), refused: why },
          state: STILL,
        }),
        NotHeard: ({ why }, self) => ({
          model: {
            drafts: withWords(self, [...self.state.words, ...self.state.draft]),
            refused: why,
          },
          state: STILL,
        }),
      },
    },
    Finishing: {
      on: {
        Heard: ({ words, draft }, { state }) => ({
          state: { ...state, words, draft },
        }),
        DropAsked: () => ({ state: STILL }),
        Written: ({ words }, self) => ({
          model: { drafts: withWords(self, words) },
          state: STILL,
        }),
        NotWritten: ({ why, words }, self) => ({
          model: { drafts: withWords(self, words), refused: why },
          state: STILL,
        }),
        NotHeard: ({ why }, self) => ({
          model: {
            drafts: withWords(self, [...self.state.words, ...self.state.draft]),
            refused: why,
          },
          state: STILL,
        }),
      },
    },
    Stopping: {
      on: {
        Stopped: () => ({ state: STILL }),
        NotStopped: ({ why }) => ({
          model: { refused: why },
          state: STILL,
        }),
      },
    },
  },
});

export const AsksView = View.make(Asks, (self) => <Body {...self} />);
