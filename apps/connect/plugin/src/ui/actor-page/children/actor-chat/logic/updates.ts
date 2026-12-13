import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { cancel, openSettings, respond, send, start } from './commands.js';
import {
  changedModelOf,
  type ChatShape,
  choiceOf,
  heldOf,
  type Link,
  newestOf,
  riskOf,
  runningOf,
  sameLink,
  startedOf,
} from './shared/index.js';

export const init: InitOf<typeof ChatShape> = () => ({
  model: {
    open: false,
    current: null,
    events: [],
    touched: false,
    choices: null,
    chats: [],
    picked: null,
    asked: 0,
    starting: false,
    pending: null,
    answering: [],
    closing: null,
    cards: {},
    refused: null,
    settings: false,
  },
});

const opened = (current: Link | null) => ({
  current,
  events: [],
  touched: true,
  starting: false,
  pending: null,
  answering: [],
  closing: null,
  cards: {},
  refused: null,
});

export const updates: UpdatesOf<typeof ChatShape> = {
  Opened: (_, { model }) => ({
    model: { open: true, asked: model.asked + 1 },
  }),
  Closed: () => ({ model: { open: false, closing: null } }),
  NewChatAsked: () => ({ model: opened(null) }),
  ChatPicked: ({ computer, chat }, { model }) =>
    sameLink(model.current, { computer, chat })
      ? {}
      : { model: opened({ computer, chat }) },
  ModelPicked: ({ computer, model: chosen }, self) => {
    const { current } = self.model;
    const started = startedOf(self);
    if (current !== null && computer !== current.computer) return {};
    if (started !== null && chosen.provider !== started.model.provider)
      return {};
    return { model: { picked: { computer, model: chosen } } };
  },
  Sent: ({ text }, self) => {
    const said = text.trim();
    if (said === '' || runningOf(self)) return {};
    const { current } = self.model;
    const choice = choiceOf(self);
    if (current === null) {
      if (choice === null) return {};
      return {
        model: { starting: true, pending: said, touched: true, refused: null },
        command: start({
          computer: choice.computer,
          target: self.props.target ?? choice.computer,
          model: choice.model,
          text: said,
        }),
      };
    }
    const model = changedModelOf(self);
    return {
      model: { pending: said, touched: true, refused: null },
      command: send({
        computer: current.computer,
        chat: current.chat,
        text: said,
        ...(model === undefined ? {} : { model }),
      }),
    };
  },
  Answered: ({ approval, approve }, self) => {
    const { current, answering } = self.model;
    if (
      current === null ||
      answering.includes(approval) ||
      !heldOf(self).some((held) => held.approval === approval)
    )
      return {};
    return {
      model: { answering: [...answering, approval], refused: null },
      command: respond({ ...current, approval, approve }),
    };
  },
  Stopped: (_, self) =>
    self.model.current === null || !runningOf(self)
      ? {}
      : { command: cancel(self.model.current) },
  SettingsAsked: (_, { model }) =>
    model.settings ? { model: { open: false }, command: openSettings({}) } : {},
  SettingsOffered: () => ({ model: { settings: true } }),
  LinkAsked: ({ computer, chat }, { model }) => ({
    model: {
      ...opened({ computer, chat }),
      open: true,
      asked: model.asked + 1,
    },
  }),
  ChoicesKnown: ({ choices }) => ({ model: { choices } }),
  ChatsKnown: ({ chats }, { model }) =>
    model.touched || model.current !== null
      ? { model: { chats } }
      : { model: { chats, current: newestOf(chats) } },
  Heard: ({ computer, chat, event }, { model }) => {
    if (!sameLink(model.current, { computer, chat })) return {};
    if (event._tag === 'Started') return { model: { events: [event] } };
    const events = [...model.events, event];
    if (event._tag === 'Prompted' && event.text === model.pending)
      return { model: { events, pending: null } };
    if (event._tag === 'Ended' || event._tag === 'Failed')
      return { model: { events, asked: model.asked + 1 } };
    return { model: { events } };
  },
  ChatBegan: ({ computer, chat }, { model }) => ({
    model: {
      current: { computer, chat },
      events: [],
      starting: false,
      asked: model.asked + 1,
    },
  }),
  Refused: ({ why }) => ({
    model: { starting: false, pending: null, refused: why },
  }),
  Responded: ({ approval, approved, why }, self) => {
    const answering = self.model.answering.filter((each) => each !== approval);
    if (why !== null) return { model: { answering, refused: why } };
    const closes = approved && riskOf(self, approval) === 'warning';
    return {
      model: closes ? { answering, closing: approval } : { answering },
    };
  },
  CardLoaded: ({ approval, data }, { model }) => ({
    model: { cards: { ...model.cards, [approval]: { _tag: 'Loaded', data } } },
  }),
  CardFailed: ({ approval, why }, { model }) => ({
    model: { cards: { ...model.cards, [approval]: { _tag: 'Failed', why } } },
  }),
  ClosingEnded: () => ({ model: { open: false, closing: null } }),
};
