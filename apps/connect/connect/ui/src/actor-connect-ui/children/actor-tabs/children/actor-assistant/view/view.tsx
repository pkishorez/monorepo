import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import type { ChatSeen } from '../../../../../../replica/index.ts';
import { awayLine, linkTo, reachOf } from '../../../../../shared/index.ts';
import { Rename } from '../../../view/shared/index.ts';
import type { AssistantPlace } from '../../../shared/index.ts';
import type { AssistantShape } from '../shape.ts';
import {
  agentForNew,
  agentOf,
  agentsSeen,
  chatsRead,
  chatsSeen,
  removedLine,
  settingsForNew,
} from '../shared/index.ts';
import { ChatRows } from './chat-rows.tsx';
import { ComputerSwitcher } from './computer-switcher.tsx';
import { NewChat } from './new-chat.tsx';
import { LoadingRows, Unsent, UsesPage, useWasOpen } from './shared/index.ts';

export function Body({
  chat,
  ...self
}: ViewPropsOf<typeof AssistantShape> & {
  readonly chat: ReadonlyArray<ReactNode>;
}) {
  const { root, model, props, send } = self;
  const { computer, computers, connections, isPrimary, chatId, isUses } = props;
  const { computerId, name } = computer;
  const [naming, setNaming] = useState<ChatSeen | null>(null);
  const [isNaming, setIsNaming] = useState(false);
  const chats = chatsSeen(self);
  const { removed } = model;
  const isPending = chatsRead(self)._tag === 'Pending';
  const isHere = reachOf(props) !== null;
  const away =
    linkTo(connections, computer) === 'Connecting'
      ? null
      : awayLine(connections, computer);
  const go = (to: Partial<Omit<typeof AssistantPlace.Type, '_tag'>>) =>
    send({
      _tag: 'Went',
      to: {
        _tag: 'Assistant',
        computerId,
        chatId: null,
        isUses: false,
        ...to,
      },
    });
  const agents = agentsSeen(self);
  const agent = agentForNew(self);
  const settings = settingsForNew(self);
  const isUsesOfNew = isUses && chatId === null;
  const wasUses = useWasOpen(isUsesOfNew);
  const uses = wasUses && (
    <UsesPage
      title="A new chat uses"
      back="Back to your chats"
      line="It starts with what its agent is set to, and keeps what you choose here."
      away={away}
      agent={agent}
      settings={settings}
      agents={agents ?? []}
      apps={props.apps}
      without={model.without}
      isOff={false}
      onAgent={(agentId) => send({ _tag: 'AgentChosen', agentId })}
      onSettings={(chosen) =>
        send({ _tag: 'SettingsChosen', settings: chosen })
      }
      onApp={(app, isOn) => send({ _tag: 'AppSwitched', app, isOn })}
    />
  );
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail align="center">
        <TrailScreen name="Assistant">
          <Page
            header={
              <Header>
                <ComputerSwitcher
                  computer={computer}
                  computers={computers}
                  connections={connections}
                  isPrimary={isPrimary}
                  onChoose={(picked) => go({ computerId: picked })}
                  onMakePrimary={() => send({ _tag: 'PrimaryAsked' })}
                />
              </Header>
            }
            dock={
              <>
                <Unsent
                  prompts={model.unsent.filter(
                    (one) =>
                      !chats.some((known) => known.chatId === one.chatId),
                  )}
                  isOff={!isHere}
                  onRetry={(promptId) => send({ _tag: 'RetryAsked', promptId })}
                  onDrop={(promptId) => send({ _tag: 'DropAsked', promptId })}
                />
                <NewChat
                  computer={name}
                  away={away}
                  isHere={isHere}
                  hasAgents={agents !== null}
                  agent={agent}
                  settings={settings}
                  apps={props.apps}
                  without={model.without}
                  onUses={() => go({ isUses: true })}
                  onSetUp={(agent) =>
                    send({
                      _tag: 'Went',
                      to:
                        agent === null
                          ? { _tag: 'Computer', computerId }
                          : { _tag: 'Agent', computerId, agent },
                    })
                  }
                  onStart={(asked) => send({ _tag: 'StartAsked', ...asked })}
                />
              </>
            }
          >
            {isPending && isHere && <LoadingRows />}
            {isPending && !isHere && away !== null && (
              <p className="pt-3 text-body text-pretty text-muted-foreground">
                Its chats show here once {name} is back.
              </p>
            )}
            {!isPending && chats.length === 0 && (
              <Empty className="pt-16">
                <EmptyTitle>What can I do for you?</EmptyTitle>
                <EmptyDescription>
                  Ask for anything. It works on {name}, with the files and tools
                  there, and goes on when you close Connect.
                </EmptyDescription>
              </Empty>
            )}
            {chats.length > 0 && (
              <ChatRows
                chats={chats}
                open={chatId}
                isHere={isHere}
                agentOf={(agentId) => agentOf(self, agentId)}
                onOpen={(opened) => go({ chatId: opened })}
                onRename={(renamed) => {
                  setNaming(renamed);
                  setIsNaming(true);
                }}
                onRemove={(removed) =>
                  send({ _tag: 'RemoveAsked', chatId: removed })
                }
              />
            )}
          </Page>
        </TrailScreen>
        <TrailNext
          open={chatId !== null || isUses}
          onOpenChange={(isOpen) =>
            go(
              isOpen
                ? { chatId: props.justClosed, isUses: chat.length === 0 }
                : {},
            )
          }
        >
          {isUsesOfNew || chat.length === 0 ? uses : chat}
        </TrailNext>
      </Trail>
      <ToastNotice
        type="error"
        title={
          model.refused === null || chatId !== null
            ? null
            : `That didn’t work: ${model.refused}`
        }
        onGone={() => send({ _tag: 'NoticeGone', notice: 'refused' })}
      />
      <ToastNotice
        about={removed}
        title={
          removed === null || chatId !== null ? null : removedLine(removed)
        }
        action={
          isHere
            ? { label: 'Undo', onAction: () => send({ _tag: 'UndoAsked' }) }
            : null
        }
        onGone={() => send({ _tag: 'NoticeGone', notice: 'removed' })}
      />
      <Rename
        isOpen={isNaming}
        title="Rename this chat"
        name={naming?.title ?? ''}
        onClose={() => setIsNaming(false)}
        onRename={(title) => {
          if (naming !== null)
            send({ _tag: 'RenameAsked', chatId: naming.chatId, title });
        }}
      />
    </div>
  );
}
