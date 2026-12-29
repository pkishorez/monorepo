import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { View } from '@kestack/kabuki/react';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddMemory,
  ChangeMemory,
  ChangeSchedule,
  ForgetMemory,
  KnownAgents,
  KnownChats,
  KnownMemories,
  KnownSchedules,
  MakePrimary,
  RemoveChat,
  RemoveSchedule,
  RenameChat,
  RestoreChat,
  RestoreMemory,
  RestoreSchedule,
} from '../../../../../replica/index.ts';
import { Chat, ChatView } from './children/actor-chat/index.ts';
import { arrived, ask, forgetChats, sendPrompt, startChat } from './effects.ts';
import { AssistantShape } from './shape.ts';
import type { Removed } from './shape.ts';
import {
  agentForNew,
  agentOf,
  agentsSeen,
  chatsRead,
  chatSeen,
  chatsSeen,
  listedNow,
  memoriesSeen,
  needsAnswer,
  nowThere,
  removedId,
  schedulesSeen,
  there,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const ANSWERED = {
  done: () => ({ _tag: 'Done' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'Refused', why: message }) as const,
};

const orNotRemoved = (id: string) => ({
  ...ANSWERED,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'NotRemoved', id, why: message }) as const,
});

const restore = (
  at: NonNullable<ReturnType<typeof there>>,
  removed: Removed,
) => {
  const answers = {
    ...ANSWERED,
    failed: ({ message }: { readonly message: string }) =>
      ({ _tag: 'NotRestored', removed, why: message }) as const,
  };
  switch (removed._tag) {
    case 'Chat':
      return RestoreChat.run({ ...at, chat: removed.chat }, answers);
    case 'Schedule':
      return RestoreSchedule.run(
        { ...at, schedule: removed.schedule },
        answers,
      );
    case 'Memory':
      return RestoreMemory.run({ ...at, memory: removed.memory }, answers);
  }
};

const NOTHING_SAID = { refused: null, removed: null };

const AS_USUAL = { agentId: null, without: [] };

type Self = Pick<InstanceOf<typeof AssistantShape>, 'props' | 'model' | 'data'>;

const others = <A extends { readonly promptId: string }>(
  unsent: ReadonlyArray<A>,
  which: string,
) => unsent.filter(({ promptId }) => promptId !== which);

const asking = (
  self: Self,
  asked: {
    readonly chatId: string;
    readonly promptId: string;
    readonly text: string;
    readonly agentId: string;
    readonly without: ReadonlyArray<string>;
  },
) => {
  const at = there(self.props);
  if (at === null) return {};
  const { started, unsent } = self.model;
  const model = { ...NOTHING_SAID, unsent: others(unsent, asked.promptId) };
  if (chatsSeen(self).some(({ chatId }) => chatId === asked.chatId))
    return { model, command: sendPrompt({ ...at, ...asked }) };
  return {
    model: { ...model, ...AS_USUAL, started: [...started, asked.chatId] },
    command: startChat({ ...at, ...asked }),
    emit: {
      _tag: 'Went',
      to: {
        _tag: 'Assistant',
        computerId: at.computer,
        tab: self.props.tab,
        chatId: asked.chatId,
      },
    },
  } as const;
};

export const Assistant = AssistantShape.build({
  init: () => ({
    model: { ...AS_USUAL, started: [], unsent: [], ...NOTHING_SAID },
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
    schedules: KnownSchedules.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
    })),
    memories: KnownMemories.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
    })),
  },
  workers: {
    arrived: { each: nowThere, run: arrived },
    forgetChats: { each: listedNow, run: forgetChats },
    ask: { each: (self) => (needsAnswer(self) ? ['now'] : []), run: ask },
  },
  on: {
    Went: ({ to }, { props }) => ({
      model:
        to._tag === 'Assistant' &&
        to.computerId === props.computer.computerId &&
        to.chatId === null
          ? { refused: null }
          : NOTHING_SAID,
      emit: { _tag: 'Went', to },
    }),
    AgentChosen: ({ agentId }) => ({ model: { agentId } }),
    AppSwitched: ({ app, isOn }, { model }) => {
      const others = model.without.filter((one) => one !== app);
      return { model: { without: isOn ? others : [...others, app] } };
    },
    StartAsked: (asked, self) => {
      const agent = agentForNew(self);
      return agent === null
        ? {}
        : asking(self, {
            chatId: asked.chatId,
            promptId: asked.promptId,
            text: asked.text,
            agentId: agent.agentId,
            without: self.model.without,
          });
    },
    SendAsked: (asked, self) => {
      const chat = chatsSeen(self).find(
        ({ chatId }) => chatId === asked.chatId,
      );
      return chat === undefined
        ? {}
        : asking(self, {
            chatId: asked.chatId,
            promptId: asked.promptId,
            text: asked.text,
            agentId: chat.agentId,
            without: chat.without,
          });
    },
    RetryAsked: ({ promptId }, self) => {
      const again = self.model.unsent.find((one) => one.promptId === promptId);
      return again === undefined ? {} : asking(self, again);
    },
    DropAsked: ({ promptId }, { model }) => ({
      model: { unsent: others(model.unsent, promptId) },
    }),
    Arrived: ({ promptId }, { model }) => ({
      model: { unsent: others(model.unsent, promptId) },
    }),
    Started: ({ chatId }, { model }) => ({
      model: { started: model.started.filter((id) => id !== chatId) },
    }),
    NotSent: (
      { chatId, promptId, text, agentId, without, why },
      { model: { started, unsent } },
    ) => ({
      model: {
        started: started.filter((id) => id !== chatId),
        unsent: [
          ...others(unsent, promptId),
          { chatId, promptId, text, agentId, without, why },
        ],
      },
      ...(started.includes(chatId)
        ? { emit: { _tag: 'ChatGone', chatId } }
        : {}),
    }),
    RenameAsked: ({ chatId, title }, { props }) => {
      const at = there(props);
      return at === null
        ? {}
        : {
            model: NOTHING_SAID,
            command: RenameChat.run({ ...at, chatId, title }, ANSWERED),
          };
    },
    RemoveAsked: ({ chatId }, self) => {
      const at = there(self.props);
      const removed = chatsSeen(self).find((chat) => chat.chatId === chatId);
      return at === null || removed === undefined
        ? {}
        : {
            model: {
              refused: null,
              removed: {
                _tag: 'Chat',
                chat: Replica.value(removed),
                hadSchedules: (schedulesSeen(self) ?? []).some(
                  (one) => one.chatId === chatId && one.state !== 'Done',
                ),
              },
              unsent: self.model.unsent.filter((one) => one.chatId !== chatId),
            },
            command: RemoveChat.run({ ...at, chatId }, orNotRemoved(chatId)),
            emit: { _tag: 'ChatGone', chatId },
          };
    },
    UndoAsked: (_, { props, model: { removed } }) => {
      const at = there(props);
      return at === null || removed === null
        ? {}
        : {
            model: NOTHING_SAID,
            command: restore(at, removed),
          };
    },
    ScheduleChangeAsked: ({ scheduleId, change }, { props }) => {
      const at = there(props);
      return at === null
        ? {}
        : {
            model: NOTHING_SAID,
            command: ChangeSchedule.run(
              { ...at, scheduleId, change },
              ANSWERED,
            ),
          };
    },
    ScheduleRemoveAsked: ({ scheduleId }, self) => {
      const at = there(self.props);
      const schedule = schedulesSeen(self)?.find(
        (one) => one.scheduleId === scheduleId,
      );
      return at === null || schedule === undefined
        ? {}
        : {
            model: { refused: null, removed: { _tag: 'Schedule', schedule } },
            command: RemoveSchedule.run(
              { ...at, scheduleId },
              orNotRemoved(scheduleId),
            ),
          };
    },
    RememberAsked: ({ memoryId, text }, { props }) => {
      const at = there(props);
      return at === null
        ? {}
        : {
            model: NOTHING_SAID,
            command: AddMemory.run(
              { ...at, memory: { memoryId, text } },
              ANSWERED,
            ),
          };
    },
    MemoryChangeAsked: ({ memoryId, text }, { props }) => {
      const at = there(props);
      return at === null
        ? {}
        : {
            model: NOTHING_SAID,
            command: ChangeMemory.run(
              { ...at, memory: { memoryId, text } },
              ANSWERED,
            ),
          };
    },
    ForgetAsked: ({ memoryId }, self) => {
      const at = there(self.props);
      const memory = memoriesSeen(self)?.find(
        (one) => one.memoryId === memoryId,
      );
      return at === null || memory === undefined
        ? {}
        : {
            model: { refused: null, removed: { _tag: 'Memory', memory } },
            command: ForgetMemory.run(
              { ...at, memoryId },
              orNotRemoved(memoryId),
            ),
          };
    },
    PrimaryAsked: (_, { props }) => ({
      model: NOTHING_SAID,
      command: MakePrimary.run(
        { account: props.account.id, computerId: props.computer.computerId },
        ANSWERED,
      ),
    }),
    Done: () => ({}),
    Refused: ({ why }) => ({ model: { refused: why } }),
    NoticeGone: ({ notice }) => ({ model: { [notice]: null } }),
    NotRemoved: ({ id, why }, { model: { removed } }) => ({
      model: {
        refused: why,
        removed: removed === null || removedId(removed) === id ? null : removed,
      },
    }),
    NotRestored: ({ removed, why }) => ({
      model: { refused: why, removed },
    }),
  },
  children: {
    chat: Actor.child(Chat, {
      each: ({ props }) => {
        const drawn = props.chatId ?? props.justClosed;
        return drawn === null ? [] : [drawn];
      },
      key: (chatId) => chatId,
      props: (self) => {
        const chat = chatSeen(self, self.row);
        return {
          account: self.props.account,
          connections: self.props.connections,
          computer: self.props.computer,
          computers: self.props.computers,
          apps: self.props.apps,
          chatId: self.row,
          chat,
          agent:
            chat === null ? null : (agentOf(self, chat.agentId)?.name ?? null),
          hasAgents: agentsSeen(self) !== null,
          unsent: self.model.unsent.filter(({ chatId }) => chatId === self.row),
          refused: self.model.refused,
          removed: self.model.removed,
          schedules: schedulesSeen(self),
          memories: memoriesSeen(self),
          isComing:
            self.model.started.includes(self.row) ||
            chatsRead(self)._tag === 'Pending',
        };
      },
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        Said: ({ promptId, text }, chatId) => ({
          _tag: 'SendAsked',
          chatId,
          promptId,
          text,
        }),
        Retried: ({ promptId }) => ({ _tag: 'RetryAsked', promptId }),
        Dropped: ({ promptId }) => ({ _tag: 'DropAsked', promptId }),
        Renamed: ({ title }, chatId) => ({
          _tag: 'RenameAsked',
          chatId,
          title,
        }),
        Removed: (_, chatId) => ({ _tag: 'RemoveAsked', chatId }),
        ScheduleChanged: ({ scheduleId, change }) => ({
          _tag: 'ScheduleChangeAsked',
          scheduleId,
          change,
        }),
        ScheduleRemoved: ({ scheduleId }) => ({
          _tag: 'ScheduleRemoveAsked',
          scheduleId,
        }),
        Forgotten: ({ memoryId }) => ({ _tag: 'ForgetAsked', memoryId }),
        Undone: () => ({ _tag: 'UndoAsked' }),
      },
    }),
  },
});

export const AssistantView = View.make(Assistant, (self) => (
  <Body
    {...self}
    chat={self.children.chat.map((one) => (
      <ChatView key={one.key} instance={one} />
    ))}
  />
));
