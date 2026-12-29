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
import type { ChatSeen } from '../../../../../../replica/index.ts';
import { awayLine, linkTo, reachOf } from '../../../../../shared/index.ts';
import {
  problemNotice,
  removedNotice,
  Rename,
} from '../../../view/shared/index.ts';
import type { AssistantShape } from '../shape.ts';
import {
  agentForNew,
  agentOf,
  agentsSeen,
  chatsRead,
  chatsSeen,
} from '../shared/index.ts';
import { ChatRows, LoadingChats } from './chat-rows.tsx';
import { ComputerSwitcher } from './computer-switcher.tsx';
import { NewChat } from './new-chat.tsx';
import { Unsent } from './shared/index.ts';

export function Body({
  chat,
  ...self
}: ViewPropsOf<typeof AssistantShape> & {
  readonly chat: ReadonlyArray<ReactNode>;
}) {
  const { root, model, props, send } = self;
  const { computer, computers, connections, isPrimary, chatId } = props;
  const { computerId, name } = computer;
  const [naming, setNaming] = useState<ChatSeen | null>(null);
  const [isNaming, setIsNaming] = useState(false);
  const chats = chatsSeen(self);
  const isPending = chatsRead(self)._tag === 'Pending';
  const isHere = reachOf(props) !== null;
  const away =
    linkTo(connections, computer) === 'Connecting'
      ? null
      : awayLine(connections, computer);
  const open = (at: string, opened: string | null) =>
    send({
      _tag: 'Went',
      to: { _tag: 'Assistant', computerId: at, chatId: opened },
    });
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail align="center">
        <TrailScreen name="Assistant">
          <Page
            notices={[
              model.refused === null
                ? null
                : problemNotice(
                    'refused',
                    `That didn’t work: ${model.refused}`,
                  ),
              model.removed === null
                ? null
                : removedNotice(
                    `“${model.removed.title}” is removed.`,
                    () => send({ _tag: 'UndoAsked' }),
                    !isHere,
                  ),
            ]}
            header={
              <Header>
                <ComputerSwitcher
                  computer={computer}
                  computers={computers}
                  connections={connections}
                  isPrimary={isPrimary}
                  onChoose={(picked) => open(picked, null)}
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
                  agents={agentsSeen(self)}
                  agent={agentForNew(self)}
                  apps={props.apps}
                  without={model.without}
                  onApp={(app, isOn) =>
                    send({ _tag: 'AppSwitched', app, isOn })
                  }
                  onAgent={(agentId) => send({ _tag: 'AgentChosen', agentId })}
                  onSetUp={(agent) =>
                    send({
                      _tag: 'Went',
                      to: { _tag: 'Computer', computerId, agent },
                    })
                  }
                  onStart={(asked) => send({ _tag: 'StartAsked', ...asked })}
                />
              </>
            }
          >
            {isPending && isHere && <LoadingChats />}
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
                onOpen={(opened) => open(computerId, opened)}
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
        <TrailNext onOpenChange={() => open(computerId, null)}>
          {chat}
        </TrailNext>
      </Trail>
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
