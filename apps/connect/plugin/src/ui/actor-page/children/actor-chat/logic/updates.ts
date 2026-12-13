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

type Updates = UpdatesOf<typeof ChatShape>;

const IDLE = { _tag: 'Idle' } as const;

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
    turns: 0,
    answers: {},
    cards: {},
    settings: false,
  },
  state: IDLE,
});

const opened = (current: Link | null) => ({
  model: {
    current,
    events: [],
    touched: true,
    answers: {},
    cards: {},
  },
  state: IDLE,
});

const heard: Updates['Heard'] = ({ computer, chat, event }, { model }) => {
  if (!sameLink(model.current, { computer, chat })) return {};
  if (event._tag === 'Started') return { model: { events: [event] } };
  const events = [...model.events, event];
  if (event._tag === 'Ended' || event._tag === 'Failed')
    return { model: { events, asked: model.asked + 1 } };
  return { model: { events } };
};

const answered: Updates['Answered'] = ({ approval, approve }, self) => {
  const { current, answers } = self.model;
  if (
    current === null ||
    approval in answers ||
    !heldOf(self).some((held) => held.approval === approval)
  )
    return {};
  return {
    model: { answers: { ...answers, [approval]: approve } },
    command: respond({ ...current, approval, approve }),
  };
};

export const updates: Updates = {
  Opened: (_, { model }) => ({
    model: { open: true, asked: model.asked + 1 },
  }),
  Closed: () => ({ model: { open: false } }),
  NewChatAsked: () => opened(null),
  ChatPicked: ({ computer, chat }, { model }) =>
    sameLink(model.current, { computer, chat })
      ? {}
      : opened({ computer, chat }),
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
    const turn = self.model.turns + 1;
    if (current === null) {
      const choice = choiceOf(self);
      if (choice === null) return {};
      return {
        model: { turns: turn, touched: true },
        state: { _tag: 'Starting', text: said, turn },
        command: start({
          computer: choice.computer,
          target: self.props.target ?? choice.computer,
          model: choice.model,
          text: said,
          turn,
        }),
      };
    }
    const model = changedModelOf(self);
    return {
      model: { turns: turn, touched: true },
      state: { _tag: 'Sending', text: said, turn },
      command: send({
        computer: current.computer,
        chat: current.chat,
        text: said,
        turn,
        ...(model === undefined ? {} : { model }),
      }),
    };
  },
  Answered: answered,
  Stopped: (_, self) =>
    self.model.current === null || !runningOf(self)
      ? {}
      : { command: cancel(self.model.current) },
  SettingsAsked: (_, { model }) =>
    model.settings ? { model: { open: false }, command: openSettings({}) } : {},
  SettingsOffered: () => ({ model: { settings: true } }),
  LinkAsked: ({ computer, chat }, { model }) => {
    const link = opened({ computer, chat });
    return {
      ...link,
      model: { ...link.model, open: true, asked: model.asked + 1 },
    };
  },
  ChoicesKnown: ({ choices }) => ({ model: { choices } }),
  ChatsKnown: ({ chats }, { model }) =>
    model.touched || model.current !== null
      ? { model: { chats } }
      : { model: { chats, current: newestOf(chats) } },
  Heard: heard,
  Refused: ({ why }) => ({ state: { _tag: 'Refused', why } }),
  Responded: ({ approval, approved, why }, self) => {
    if (why !== null) {
      const { [approval]: _, ...answers } = self.model.answers;
      return { model: { answers }, state: { _tag: 'Refused', why } };
    }
    return approved && riskOf(self, approval) === 'warning'
      ? { state: { _tag: 'Closing', approval } }
      : {};
  },
  CardLoaded: ({ approval, data }, { model }) => ({
    model: { cards: { ...model.cards, [approval]: { _tag: 'Loaded', data } } },
  }),
  CardFailed: ({ approval, why }, { model }) => ({
    model: { cards: { ...model.cards, [approval]: { _tag: 'Failed', why } } },
  }),
};

export const startingUpdates: UpdatesOf<typeof ChatShape, 'Starting'> = {
  ChatBegan: ({ computer, chat, turn }, { model, state }) =>
    turn !== state.turn
      ? {}
      : {
          model: {
            current: { computer, chat },
            events: [],
            asked: model.asked + 1,
          },
          state: { _tag: 'Sending', text: state.text, turn },
        },
  StartFailed: ({ why, turn }, { state }) =>
    turn !== state.turn ? {} : { state: { _tag: 'Refused', why } },
  Refused: () => ({}),
};

export const sendingUpdates: UpdatesOf<typeof ChatShape, 'Sending'> = {
  Heard: (message, self) => {
    const change = heard(message, self);
    const { event } = message;
    return event._tag === 'Prompted' &&
      event.text === self.state.text &&
      sameLink(self.model.current, message)
      ? { ...change, state: IDLE }
      : change;
  },
  SendFailed: ({ why, turn }, { state }) =>
    turn !== state.turn ? {} : { state: { _tag: 'Refused', why } },
};

export const refusedUpdates: UpdatesOf<typeof ChatShape, 'Refused'> = {
  Answered: (message, self) => {
    const change = answered(message, self);
    return change.command === undefined ? change : { ...change, state: IDLE };
  },
};

export const closingUpdates: UpdatesOf<typeof ChatShape, 'Closing'> = {
  Closed: () => ({ model: { open: false }, state: IDLE }),
  ClosingEnded: () => ({ model: { open: false }, state: IDLE }),
};
