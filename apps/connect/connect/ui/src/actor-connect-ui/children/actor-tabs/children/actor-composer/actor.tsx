import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { View } from '@kestack/kabuki/react';
import type { Word } from '@kestack/plugin-voice';
import {
  ChangeChat,
  KnownAgents,
  KnownChats,
  FilesToSend,
  KnownFavourites,
  KnownFilesToSend,
  KnownMessagesToSend,
  KnownUploadProgress,
  UseApps,
} from '../../../../../replica/index.ts';
import { agentsSeen, onComputer, waitingIn } from '../../shared/index.ts';
import {
  ModelPicker,
  ModelPickerView,
} from './children/actor-model-picker/index.ts';
import { Asks, AsksView } from './children/actor-asks/index.ts';
import {
  addFiles,
  bringFiles,
  findFile,
  removeFile,
  takeBack,
  waitToSend,
  forget,
  rewrite,
  sendPrompt,
  startChat,
  talk,
} from './effects/index.ts';
import { ComposerShape } from './shape.ts';
import type { Prompt, Setup, Unwritten } from './shape.ts';
import {
  agentNow,
  asksNow,
  canSend,
  canTalk,
  filesNow,
  FOLDERS,
  isChatGone,
  joined,
  placeNow,
  settingsNow,
  takenBackHere,
  textOf,
  titleNow,
  whyNotTaken,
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

const forgetting = ({ model: { notice } }: Pick<Self, 'model'>) =>
  notice?._tag === 'ThrownAway' && notice.unwritten !== null
    ? [forget({ noteId: notice.unwritten.noteId })]
    : [];

const sending = (self: Self, prompt: Prompt) => {
  const { chatId, promptId, computerId } = prompt;
  const args = { account: self.props.account.id, prompt };
  const said = { _tag: 'Sending', chatId, promptId } as const;
  const model = { refused: null, notice: null, saving: promptId };
  const fileIds = filesNow(self).map(({ fileId }) => fileId);
  const waiting = waitingIn(self, chatId);
  const now = self.props.chatId === null ? startChat(args) : sendPrompt(args);
  const command = [
    fileIds.length === 0 && waiting.length === 0
      ? now
      : waitToSend({
          ...args,
          fileIds,
          isNew:
            self.props.chatId === null ||
            waiting.some(({ start }) => start !== null),
        }),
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
  const isNothing = text === '' && filesNow(self).length === 0;
  const isSaving = self.model.saving !== null;
  if (
    isNothing ||
    isSaving ||
    agent === null ||
    settings === null ||
    !canSend(self)
  )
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
  return {
    model: { refused: null },
    command: ChangeChat.run(
      {
        ...onComputer(props),
        chatId: props.chatId,
        settings: picked.settings,
      },
      CHANGED,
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
      notice: null,
      refused: null,
      saving: null,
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
    favourites: KnownFavourites.read(({ props }) => ({
      account: props.account.id,
    })),
    files: KnownFilesToSend.read(({ props }) => onComputer(props)),
    messages: KnownMessagesToSend.read(({ props }) => onComputer(props)),
    progress: KnownUploadProgress.read(({ props }) => onComputer(props)),
  },
  workers: {
    bringFiles: {
      each: ({ props }) =>
        props.chatId === null ? [props.computer.computerId] : [],
      run: bringFiles,
    },
    takeBack: { each: takenBackHere, run: takeBack },
    putAway: {
      while: ({ props, model }) => model.isTyping && !props.isShown,
      run: ({ send }) => send({ _tag: 'TypingTurned', isOn: false }),
    },
    leave: {
      while: (self) =>
        (self.state._tag === 'Starting' || self.state._tag === 'Talking') &&
        (isChatGone(self) || asksNow(self).length > 0),
      run: ({ send }) => send({ _tag: 'TalkEnded' }),
    },
    talk: {
      each: ({ state }) =>
        state._tag === 'Starting' ||
        state._tag === 'Talking' ||
        state._tag === 'Finishing'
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
    Started: ({ promptId }) => ({
      model: { saving: null },
      emit: { _tag: 'Settled', promptId },
    }),
    Sent: ({ promptId }) => ({
      model: { saving: null },
      emit: { _tag: 'Settled', promptId },
    }),
    NotSent: ({ why, ...prompt }, { props, model }) => {
      const { chatId, promptId, computerId, agentId, settings } = prompt;
      const settled = { _tag: 'Settled', promptId } as const;
      const back = {
        text: joined(prompt.text, model.text),
        refused: why,
        saving: null,
      };
      if (props.chatId !== null) return { model: back, emit: settled };
      return {
        model: {
          ...back,
          picked: model.picked ?? { computerId, agentId, settings },
          without: model.without.length > 0 ? model.without : prompt.without,
        },
        emit: [{ _tag: 'ChatGone', chatId }, settled],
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
    AppsPicked: ({ without }, { props }) =>
      props.chatId === null
        ? { model: { without, refused: null } }
        : {
            model: { refused: null },
            command: UseApps.run(
              { ...onComputer(props), chatId: props.chatId, without },
              CHANGED,
            ),
          },
    FilesAdded: ({ files, hasFolders }, self) => {
      const why = ({ file }: (typeof files)[number]) =>
        whyNotTaken({ name: file.name, bytes: file.size });
      const taken = files.filter((one) => why(one) === null);
      const refused = [
        ...(hasFolders ? [FOLDERS] : []),
        ...files.flatMap((one) => why(one) ?? []),
      ];
      return {
        model: { refused: refused.length === 0 ? null : refused.join(' ') },
        command:
          taken.length === 0
            ? []
            : addFiles({
                ...onComputer(self.props),
                place: placeNow(self),
                files: taken,
              }),
      };
    },
    FileRemoved: ({ fileId }, { props }) => ({
      command: removeFile({ ...onComputer(props), fileId }),
    }),
    FileTried: ({ fileId }, { props }) => ({
      command: FilesToSend.update(onComputer(props), fileId, (file) => ({
        ...file,
        problem: null,
      })),
    }),
    FileFound: ({ fileId, file }, self) => {
      const before = filesNow(self).find((one) => one.fileId === fileId);
      return file === null || before === undefined
        ? {}
        : { command: findFile({ ...onComputer(self.props), before, file }) };
    },
    FilesDone: () => ({}),
    FilesRefused: ({ why }) => ({ model: { refused: why } }),
    TakenBack: ({ text }, { model }) => ({
      model: { text: joined(text, model.text) },
    }),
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
                state: { _tag: 'Starting', talkId },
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
    Starting: {
      on: {
        MicrophoneStarted: (_, { state: { talkId } }) => ({
          state: {
            _tag: 'Talking',
            talkId,
            ...NOTHING_SAID,
            preparing: null,
          },
        }),
        AcceptAsked: () => ({ state: STILL }),
        DropAsked: () => ({ state: STILL }),
        TalkEnded: () => ({ state: STILL }),
        MicrophoneTaken: () => ({ state: STILL }),
        SendAsked: (asked, self) => ({
          ...sendingText(self, self.model.text.trim(), asked),
          state: STILL,
        }),
        NotHeard: ({ why }) => ({
          model: { notice: { _tag: 'NotStarted', why } },
          state: STILL,
        }),
      },
    },
    Talking: {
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
        TalkEnded: (_, { state: { talkId, words, draft } }) => ({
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
    asks: Actor.child(Asks, {
      while: ({ props }) => props.chatId !== null,
      props: (self) => ({
        account: self.props.account,
        connections: self.props.connections,
        computer: self.props.computer,
        apps: self.props.apps,
        chatId: self.props.chatId ?? '',
        title: titleNow(self),
        asks: asksNow(self),
        isShown: self.props.isShown,
        hasMicrophone: self.props.hasMicrophone,
      }),
    }),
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
        apps: self.props.apps,
        without: withoutNow(self),
        drawer: self.props.drawer,
      }),
      emits: {
        Picked: ({ computerId, agentId, settings }) => ({
          _tag: 'SetupPicked',
          computerId,
          agentId,
          settings,
        }),
        AppsPicked: ({ without }) => ({ _tag: 'AppsPicked', without }),
        Went: ({ to }) => ({ _tag: 'Went', to }),
        Shown: ({ drawer }) => ({ _tag: 'DrawerShown', drawer }),
      },
    }),
  },
});

export const ComposerView = View.make(Composer, (self) => (
  <Body
    {...self}
    asks={
      self.children.asks === undefined ? null : (
        <AsksView instance={self.children.asks} />
      )
    }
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
