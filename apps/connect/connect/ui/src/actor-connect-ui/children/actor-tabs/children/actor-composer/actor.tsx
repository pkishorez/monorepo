import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { View } from '@kestack/kabuki/react';
import type { Word } from '@kestack/plugin-voice';
import {
  ChangeChat,
  KnownAgents,
  KnownChats,
  UseApp,
} from '../../../../../replica/index.ts';
import { agentsSeen, there } from '../../shared/index.ts';
import {
  ModelPicker,
  ModelPickerView,
} from './children/actor-model-picker/index.ts';
import {
  arrived,
  forget,
  rewrite,
  sendPrompt,
  startChat,
  talk,
} from './effects.ts';
import { ComposerShape } from './shape.ts';
import type { Prompt, Setup, Unwritten } from './shape.ts';
import {
  agentNow,
  canSend,
  canTalk,
  isChatGone,
  joined,
  nowThere,
  settingsNow,
  textOf,
  withoutNow,
} from './shared/index.ts';
import { Body, Notices } from './view/index.ts';

type Self = Pick<InstanceOf<typeof ComposerShape>, 'props' | 'model' | 'data'>;

const STILL = { _tag: 'Still' } as const;

const FOLDED = { isTyping: false, isUnfolded: false };

const KEEP = { _tag: 'Keep' } as const;

const NOTHING_SAID = { words: [], draft: [] };

const CHANGED = {
  done: () => ({ _tag: 'Changed' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'NotChanged', why: message }) as const,
};

const others = ({ model: { unsent } }: Pick<Self, 'model'>, which: string) =>
  unsent.filter(({ promptId }) => promptId !== which);

const forgetting = ({ model: { notice } }: Pick<Self, 'model'>) =>
  notice?._tag === 'ThrownAway' && notice.unwritten !== null
    ? [forget({ noteId: notice.unwritten.noteId })]
    : [];

const sending = (self: Self, prompt: Prompt) => {
  const at = there(self.props);
  if (at === null) return null;
  const { chatId, promptId, computerId } = prompt;
  const { account, address, key } = at;
  const args = { account, address, key, prompt };
  const said = { _tag: 'Sending', chatId, promptId } as const;
  const model = {
    refused: null,
    notice: null,
    unsent: others(self, promptId),
  };
  const command = [
    self.props.chatId === null ? startChat(args) : sendPrompt(args),
    ...forgetting(self),
  ];
  if (self.props.chatId !== null || !self.props.isShown)
    return { model, command, emit: said };
  return {
    model,
    command,
    emit: [
      said,
      {
        _tag: 'Went',
        to: { _tag: 'Assistant', computerId, chatId, drawer: null },
      },
    ],
  } as const;
};

const sendingText = (
  self: Self,
  text: string,
  asked: { readonly chatId: string; readonly promptId: string },
) => {
  const agent = agentNow(self);
  const settings = settingsNow(self);
  if (text === '' || agent === null || settings === null || !canSend(self))
    return { model: { text } };
  const sent = sending(self, {
    computerId: self.props.computer.computerId,
    chatId: self.props.chatId ?? asked.chatId,
    promptId: asked.promptId,
    text,
    agentId: agent.agentId,
    settings,
    without: withoutNow(self),
  });
  if (sent === null) return { model: { text } };
  return {
    ...sent,
    model: { ...sent.model, text: '', picked: null, without: [] },
  };
};

const picking = ({ props }: Pick<Self, 'props'>, picked: Setup) => {
  if (props.chatId === null) {
    const { computerId } = picked;
    const model = { picked, refused: null };
    const to = {
      _tag: 'Assistant',
      computerId,
      chatId: null,
      drawer: props.drawer,
    } as const;
    return computerId === props.computer.computerId
      ? { model }
      : ({ model, emit: { _tag: 'Went', to } } as const);
  }
  const at = there(props);
  return at === null
    ? {}
    : {
        model: { refused: null },
        command: ChangeChat.run(
          { ...at, chatId: props.chatId, settings: picked.settings },
          CHANGED,
        ),
      };
};

const switching = (self: Self, apps: ReadonlyArray<string>, isOn: boolean) => {
  const { props, model } = self;
  if (props.chatId === null) {
    const left = model.without.filter((app) => !apps.includes(app));
    return { model: { without: isOn ? left : [...left, ...apps] } };
  }
  const at = there(props);
  if (at === null) return {};
  const { chatId } = props;
  return {
    model: { refused: null },
    command: apps.map((app) =>
      UseApp.run({ ...at, chatId, app, isOn }, CHANGED),
    ),
  };
};

const thrownAway = (
  words: ReadonlyArray<Word>,
  unwritten: Unwritten | null = null,
) => {
  const text = textOf(words);
  return {
    model: {
      notice:
        text === '' && unwritten === null
          ? null
          : ({ _tag: 'ThrownAway', text, unwritten } as const),
    },
    state: STILL,
  };
};

export const Composer = ComposerShape.build({
  init: () => ({
    model: {
      text: '',
      isTyping: false,
      isUnfolded: false,
      picked: null,
      without: [],
      unsent: [],
      notice: null,
      refused: null,
    },
    state: STILL,
  }),
  data: {
    agents: KnownAgents.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
    })),
    chats: KnownChats.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
    })),
  },
  workers: {
    arrived: { each: nowThere, run: arrived },
    putAway: {
      while: ({ props, model }) => model.isTyping && !props.isShown,
      run: ({ send }) => send({ _tag: 'TypingTurned', isOn: false }),
    },
    talk: {
      each: ({ state }) =>
        state._tag === 'Talking' || state._tag === 'Finishing'
          ? [state.talkId]
          : [],
      run: talk,
    },
  },
  on: {
    Went: ({ to }) => ({
      model: { refused: null },
      emit: { _tag: 'Went', to },
    }),
    TypingTurned: ({ isOn }) => ({ model: { isTyping: isOn } }),
    Unfolded: ({ isOn }) => ({ model: { isUnfolded: isOn } }),
    RetryAsked: ({ promptId }, self) => {
      const again = self.model.unsent.find((one) => one.promptId === promptId);
      return again === undefined ||
        (self.props.chatId !== null && !canSend(self))
        ? {}
        : (sending(self, again) ?? {});
    },
    UnsentDropped: ({ promptId }, self) => ({
      model: { unsent: others(self, promptId) },
    }),
    Arrived: ({ promptId }, self) => ({
      model: { unsent: others(self, promptId) },
    }),
    Started: ({ promptId }) => ({ emit: { _tag: 'Settled', promptId } }),
    Sent: ({ promptId }) => ({ emit: { _tag: 'Settled', promptId } }),
    NotSent: ({ _tag, ...prompt }, self) => {
      const { chatId, promptId } = prompt;
      const settled = { _tag: 'Settled', promptId } as const;
      return {
        model: { unsent: [...others(self, promptId), prompt] },
        emit:
          self.props.chatId === null
            ? [{ _tag: 'ChatGone', chatId }, settled]
            : settled,
      };
    },
    DrawerShown: ({ drawer }, { props: { computer, chatId } }) => ({
      emit: {
        _tag: 'Went',
        to: {
          _tag: 'Assistant',
          computerId: computer.computerId,
          chatId,
          drawer,
        },
      },
    }),
    SetupPicked: ({ computerId, agentId, settings }, self) =>
      picking(self, { computerId, agentId, settings }),
    AppSwitched: ({ app, isOn }, self) => switching(self, [app], isOn),
    AllAppsSwitched: ({ isOn }, self) => {
      const without = withoutNow(self);
      const changed = self.props.apps
        .map(({ id }) => id)
        .filter((id) => without.includes(id) === isOn);
      return switching(self, changed, isOn);
    },
    Changed: () => ({}),
    NotChanged: ({ why }) => ({ model: { refused: why } }),
    NoticeGone: ({ which }, self) => {
      if (which === 'Refused') return { model: { refused: null } };
      return self.model.notice?._tag === which
        ? { model: { notice: null }, command: forgetting(self) }
        : {};
    },
  },
  states: {
    Still: {
      on: {
        TalkAsked: ({ talkId }, self) =>
          canTalk(self)
            ? {
                model: {
                  ...FOLDED,
                  notice: null,
                  refused: null,
                },
                command: forgetting(self),
                state: {
                  _tag: 'Talking',
                  talkId,
                  ...NOTHING_SAID,
                  preparing: null,
                },
              }
            : {},
        UndoAsked: (_, { model: { text, notice } }) => {
          if (notice?._tag !== 'ThrownAway') return {};
          return notice.unwritten === null
            ? { model: { text: joined(text, notice.text), notice: null } }
            : {
                model: { ...FOLDED, notice: null },
                state: { _tag: 'Unwritten', ...notice.unwritten, draft: [] },
              };
        },
        Typed: ({ text }) => ({ model: { text } }),
        SendAsked: (asked, self) =>
          sendingText(self, self.model.text.trim(), asked),
      },
    },
    Talking: {
      workers: {
        leave: {
          while: isChatGone,
          run: ({ send }) => send({ _tag: 'ChatLeft' }),
        },
      },
      on: {
        Heard: ({ words, draft, preparing }, { state: { talkId } }) => ({
          state: { _tag: 'Talking', talkId, words, draft, preparing },
        }),
        AcceptAsked: (_, { state: { talkId, words, draft } }) => ({
          state: { _tag: 'Finishing', talkId, words, draft, next: KEEP },
        }),
        SendAsked: ({ chatId, promptId }, self) => {
          const { talkId, words, draft } = self.state;
          const { computerId } = self.props.computer;
          return canSend(self)
            ? {
                state: {
                  _tag: 'Finishing',
                  talkId,
                  words,
                  draft,
                  next: { _tag: 'Send', chatId, promptId, computerId },
                },
              }
            : {};
        },
        ChatLeft: (_, { state: { talkId, words, draft } }) => ({
          state: { _tag: 'Finishing', talkId, words, draft, next: KEEP },
        }),
        MicrophoneTaken: (
          _,
          { props: { isShown }, state: { talkId, words, draft } },
        ) => ({
          model: {
            notice:
              isShown || words.length + draft.length === 0
                ? null
                : { _tag: 'Kept' },
          },
          state: { _tag: 'Finishing', talkId, words, draft, next: KEEP },
        }),
        DropAsked: (_, { state: { words, draft } }) =>
          thrownAway([...words, ...draft]),
        Written: ({ words, isCutOff }, { model }) => ({
          model: {
            text: joined(model.text, textOf(words)),
            notice: isCutOff ? { _tag: 'CutOff' } : null,
          },
          state: STILL,
        }),
        NotWritten: ({ noteId, why, words }) => ({
          state: { _tag: 'Unwritten', noteId, why, words, draft: [] },
        }),
        NotHeard: ({ why }, { model, state: { words, draft } }) => ({
          model: {
            text: joined(model.text, textOf([...words, ...draft])),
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
        SendAsked: ({ chatId, promptId }, self) =>
          canSend(self)
            ? {
                state: {
                  ...self.state,
                  next: {
                    _tag: 'Send',
                    chatId,
                    promptId,
                    computerId: self.props.computer.computerId,
                  },
                },
              }
            : {},
        DropAsked: (_, { state: { words, draft } }) =>
          thrownAway([...words, ...draft]),
        Written: ({ words }, self) => {
          const { next } = self.state;
          const text = joined(self.model.text, textOf(words));
          return {
            ...(next._tag === 'Send' &&
            next.computerId === self.props.computer.computerId
              ? sendingText(self, text, next)
              : { model: { text } }),
            state: STILL,
          };
        },
        NotWritten: ({ noteId, why, words }) => ({
          state: { _tag: 'Unwritten', noteId, why, words, draft: [] },
        }),
        NotHeard: ({ why }, { model, state: { words, draft } }) => ({
          model: {
            text: joined(model.text, textOf([...words, ...draft])),
            refused: why,
          },
          state: STILL,
        }),
      },
    },
    Unwritten: {
      on: {
        WriteAsked: (_, { state }) => ({
          state: { ...state, _tag: 'Rewriting' },
        }),
        DropAsked: (_, { state: { noteId, why, words } }) =>
          thrownAway(words, { noteId, why, words }),
      },
    },
    Rewriting: {
      workers: {
        rewrite: { each: ({ state }) => [state.noteId], run: rewrite },
      },
      on: {
        Heard: ({ words, draft }, { state }) => ({
          state: { ...state, words, draft },
        }),
        DropAsked: (_, { state: { noteId, why, words } }) =>
          thrownAway(words, { noteId, why, words }),
        Written: ({ words }, { model }) => ({
          model: { text: joined(model.text, textOf(words)) },
          state: STILL,
        }),
        NotWritten: ({ noteId, why, words }) => ({
          state: { _tag: 'Unwritten', noteId, why, words, draft: [] },
        }),
        NotHeard: ({ why }, { state }) => ({
          state: { ...state, _tag: 'Unwritten', why },
        }),
      },
    },
  },
  children: {
    model: Actor.child(ModelPicker, {
      while: ({ props }) => props.isShown,
      props: (self) => ({
        account: self.props.account,
        connections: self.props.connections,
        computers: self.props.computers,
        computer: self.props.computer,
        agents: agentsSeen(self) ?? [],
        agent: agentNow(self),
        settings: settingsNow(self),
        isNew: self.props.chatId === null,
        isOpen: self.props.drawer === 'Model',
      }),
      emits: {
        Picked: ({ computerId, agentId, settings }) => ({
          _tag: 'SetupPicked',
          computerId,
          agentId,
          settings,
        }),
        Went: ({ to }) => ({ _tag: 'Went', to }),
        Closed: () => ({ _tag: 'DrawerShown', drawer: null }),
      },
    }),
  },
});

export const ComposerView = View.make(Composer, (self) => (
  <Body
    {...self}
    modelPicker={
      self.children.model === undefined ? null : (
        <ModelPickerView instance={self.children.model} />
      )
    }
  />
));

export const ComposerNoticesView = View.make(Composer, (self) => (
  <Notices {...self} />
));
