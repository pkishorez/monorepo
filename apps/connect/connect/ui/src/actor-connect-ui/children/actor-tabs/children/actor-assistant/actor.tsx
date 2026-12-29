import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { View } from '@kestack/kabuki/react';
import { Replica } from '@kestack/replica-toolkit';
import {
  KnownAgents,
  KnownChats,
  MakePrimary,
  RemoveChat,
  RenameChat,
  RestoreChat,
} from '../../../../../replica/index.ts';
import { Chat, ChatView } from './children/actor-chat/index.ts';
import { arrived, forgetChats, sendPrompt, startChat } from './effects.ts';
import { AssistantShape } from './shape.ts';
import {
  agentForNew,
  agentOf,
  agentsSeen,
  chatsRead,
  chatsSeen,
  listedNow,
  nowThere,
  openChat,
  there,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const ANSWERED = {
  done: () => ({ _tag: 'Done' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'Refused', why: message }) as const,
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
  },
  workers: {
    arrived: { each: nowThere, run: arrived },
    forgetChats: { each: listedNow, run: forgetChats },
  },
  on: {
    Went: ({ to }) => ({ model: NOTHING_SAID, emit: { _tag: 'Went', to } }),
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
              removed: Replica.value(removed),
              unsent: self.model.unsent.filter((one) => one.chatId !== chatId),
            },
            command: RemoveChat.run(
              { ...at, chatId },
              {
                ...ANSWERED,
                failed: ({ message }) => ({
                  _tag: 'NotRemoved',
                  chatId,
                  why: message,
                }),
              },
            ),
            emit: { _tag: 'ChatGone', chatId },
          };
    },
    UndoAsked: (_, { props, model: { removed } }) => {
      const at = there(props);
      return at === null || removed === null
        ? {}
        : {
            model: NOTHING_SAID,
            command: RestoreChat.run(
              { ...at, chat: removed },
              {
                ...ANSWERED,
                failed: ({ message }) => ({
                  _tag: 'NotRestored',
                  chat: removed,
                  why: message,
                }),
              },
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
    NotRemoved: ({ chatId, why }, { model: { removed } }) => ({
      model: {
        refused: why,
        removed: removed?.chatId === chatId ? null : removed,
      },
    }),
    NotRestored: ({ chat, why }) => ({
      model: { refused: why, removed: chat },
    }),
  },
  children: {
    chat: Actor.child(Chat, {
      each: ({ props }) => (props.chatId === null ? [] : [props.chatId]),
      key: (chatId) => chatId,
      props: (self) => {
        const chat = openChat(self);
        return {
          account: self.props.account,
          connections: self.props.connections,
          computer: self.props.computer,
          apps: self.props.apps,
          chatId: self.row,
          chat,
          agent:
            chat === null ? null : (agentOf(self, chat.agentId)?.name ?? null),
          hasAgents: agentsSeen(self) !== null,
          unsent: self.model.unsent.filter(({ chatId }) => chatId === self.row),
          refused: self.model.refused,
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
