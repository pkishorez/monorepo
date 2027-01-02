import { View } from '@kestack/kabuki/react';
import {
  AddAskedApp,
  DecideAsk,
  FilesToSend,
  KnownFilesToSend,
  KnownUploadProgress,
  MessagesOfChat,
  MessagesToSend,
  SentMessages,
} from '../../../../../../../replica/index.ts';
import {
  filesToSendSeen,
  onComputer,
  there,
} from '../../../../shared/index.ts';
import {
  answerChat,
  askLinks,
  endLinks,
  findFile,
  showCard,
  stopChat,
} from './effects.ts';
import { ChatShape } from './shape.ts';
import {
  filesToAsk,
  firstEnd,
  isRunning,
  liveCards,
  liveKey,
  promptSent,
  withEnded,
  withFailed,
  withLinks,
  withLoaded,
  withWanted,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const CHANGED = {
  done: () => ({ _tag: 'Changed' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'NotChanged', why: message }) as const,
};

export const Chat = ChatShape.build({
  init: () => ({
    model: {
      pinned: null,
      answered: [],
      refused: null,
      enlarged: null,
      whyOpen: null,
      placed: [],
      cards: {},
      files: {},
    },
    state: { _tag: 'Still' },
  }),
  data: {
    messages: MessagesOfChat.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
      chat: props.chatId,
    })),
    files: KnownFilesToSend.read(({ props }) => onComputer(props)),
    progress: KnownUploadProgress.read(({ props }) => onComputer(props)),
  },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    Sent: ({ promptId }, self) => ({
      model: { refused: null, pinned: promptSent(self, promptId) },
    }),
    AnswerAsked: ({ request, reply }, { props, model }) => {
      const at = there(props);
      return at === null || model.answered.includes(request)
        ? {}
        : {
            model: {
              refused: null,
              answered: [...model.answered, request],
            },
            command: answerChat({
              address: at.address,
              key: at.key,
              chatId: props.chatId,
              request,
              reply,
            }),
          };
    },
    Answered: () => ({}),
    NotAnswered: ({ request, why }, { model }) => ({
      model: {
        refused: why,
        answered: model.answered.filter((one) => one !== request),
      },
    }),
    DecideAsked: ({ askId, isYes, when }, { props }) => {
      const ask = props.chat?.asks.find((one) => one.askId === askId);
      if (ask === undefined) return {};
      const which = { chatId: props.chatId, askId };
      const model = { refused: null };
      if (!isYes || ask._tag !== 'AddApp')
        return {
          model,
          command: DecideAsk.run(
            { ...onComputer(props), ...which, isYes, when },
            CHANGED,
          ),
        };
      const at = there(props);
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
    WhyOpened: ({ changeId }) => ({ model: { whyOpen: changeId } }),
    WhyClosed: () => ({ model: { whyOpen: null } }),
    TryAgainAsked: (_, { model: { whyOpen } }) =>
      whyOpen === null
        ? {}
        : {
            model: { whyOpen: null },
            command: SentMessages.retry(whyOpen),
          },
    DiscardAsked: (_, { props, model: { whyOpen } }) => {
      if (whyOpen === null) return {};
      const model = { whyOpen: null };
      return props.hasStarted
        ? { model, command: SentMessages.dismiss(whyOpen) }
        : {
            model,
            command: props.unsent.map(({ changeId }) =>
              SentMessages.dismiss(changeId),
            ),
            emit: { _tag: 'Gone' },
          };
    },
    TakeBackAsked: ({ promptId }, { props }) => ({
      command: MessagesToSend.update(onComputer(props), promptId, (one) => ({
        ...one,
        isTakenBack: true,
      })),
      ...(!props.hasStarted &&
        props.unsent.length === 1 && { emit: { _tag: 'Gone' } as const }),
    }),
    FilesTriedAgain: ({ promptId }, self) => ({
      command: filesToSendSeen(self)
        .filter((file) => file.promptId === promptId)
        .map(({ fileId }) =>
          FilesToSend.update(onComputer(self.props), fileId, (file) => ({
            ...file,
            problem: null,
          })),
        ),
    }),
    FileFound: ({ fileId, file }, self) => {
      const before = filesToSendSeen(self).find((one) => one.fileId === fileId);
      return file === null || before === undefined
        ? {}
        : {
            model: { refused: null },
            command: findFile({ ...onComputer(self.props), before, file }),
          };
    },
    CardEnlarged: ({ card }) => ({ model: { enlarged: card } }),
    CardClosed: () => ({ model: { enlarged: null } }),
    CardPlaced: ({ place }, { model: { placed } }) =>
      placed.includes(place) ? {} : { model: { placed: [...placed, place] } },
    CardGone: ({ place }, { model: { placed } }) =>
      placed.includes(place)
        ? { model: { placed: placed.filter((one) => one !== place) } }
        : {},
    CardSized: ({ card, height }, { model: { cards } }) => ({
      model: {
        cards: {
          ...cards,
          [card]: { shown: cards[card]?.shown ?? null, height },
        },
      },
    }),
    CardRead: ({ card, shown }, { model: { cards } }) => ({
      model: {
        cards: {
          ...cards,
          [card]: { height: cards[card]?.height ?? null, shown },
        },
      },
    }),
    LinkWanted: ({ of }, { model: { files } }) => ({
      model: { files: withWanted(files, of) },
    }),
    Linked: ({ askedWith, of, links }, { model: { files } }) => ({
      model: { files: withLinks(files, askedWith, of, links) },
    }),
    LinkLoaded: ({ of, address }, { model: { files } }) => ({
      model: { files: withLoaded(files, of, address) },
    }),
    LinkFailed: ({ of, address }, { model: { files } }) => ({
      model: { files: withFailed(files, of, address) },
    }),
    LinksEnded: ({ until }, { model: { files } }) => ({
      model: { files: withEnded(files, until) },
    }),
    Changed: () => ({}),
    NotChanged: ({ why }) => ({ model: { refused: why } }),
    RenameAsked: ({ title }) => ({ emit: { _tag: 'Renamed', title } }),
    RemoveAsked: () => ({ emit: { _tag: 'Removed' } }),
    ScheduleChangeAsked: ({ scheduleId, change }) => ({
      model: { refused: null },
      emit: { _tag: 'ScheduleChanged', scheduleId, change },
    }),
    ScheduleRemoveAsked: ({ scheduleId }) => ({
      model: { refused: null },
      emit: { _tag: 'ScheduleRemoved', scheduleId },
    }),
    ForgetAsked: ({ memoryId }) => ({
      model: { refused: null },
      emit: { _tag: 'Forgotten', memoryId },
    }),
    UndoAsked: () => ({
      model: { refused: null },
      emit: { _tag: 'Undone' },
    }),
  },
  workers: {
    sent: {
      each: ({ props: { sending } }) => (sending === null ? [] : [sending]),
      run: (self, promptId) => self.send({ _tag: 'Sent', promptId }),
    },
    card: {
      each: (self) =>
        liveCards(self)
          .filter(({ place }) => self.model.placed.includes(place))
          .map(liveKey),
      run: showCard,
    },
    enlarged: {
      each: ({ props }) => [`in ${props.agents.join(' ')}`],
      run: (self) => self.send({ _tag: 'CardClosed' }),
    },
    links: {
      each: (self) => {
        const asked = filesToAsk(self);
        return asked === null ? [] : [`${asked.at.key} ${asked.of[0]}`];
      },
      run: askLinks,
    },
    linksEnd: {
      each: (self) => {
        const until = firstEnd(self);
        return until === null ? [] : [`${until}`];
      },
      run: (self, until) => endLinks(self, Number(until)),
    },
  },
  states: {
    Still: {
      on: {
        StopAsked: (_, { props }) => {
          const at = there(props);
          return at === null || !isRunning(props)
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
      },
    },
    Stopping: {
      on: {
        Stopped: () => ({ state: { _tag: 'Still' } }),
        NotStopped: ({ why }) => ({
          model: { refused: why },
          state: { _tag: 'Still' },
        }),
      },
    },
  },
});

export const ChatView = View.make(Chat, (self) => <Body {...self} />);
