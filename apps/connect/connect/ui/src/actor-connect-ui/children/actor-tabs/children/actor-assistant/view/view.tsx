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
import { agentOf, within } from '../../../shared/index.ts';
import type { AssistantPlace } from '../../../shared/index.ts';
import { ComposerSlot, Rename } from '../../../view/shared/index.ts';
import type { AssistantShape } from '../shape.ts';
import {
  chatsRead,
  chatsArchived,
  chatsFinished,
  chatsListed,
  removedLine,
  unsentIn,
} from '../shared/index.ts';
import { ChatRows } from './chat-rows.tsx';
import { ComputerSwitcher } from './computer-switcher.tsx';
import { ListActions } from './list-actions.tsx';
import { LoadingRows } from './shared/index.ts';
import { StopFirst } from './stop-first.tsx';

export function Body({
  archived,
  chat,
  ...self
}: ViewPropsOf<typeof AssistantShape> & {
  readonly archived: ReadonlyArray<ReactNode>;
  readonly chat: ReadonlyArray<ReactNode>;
}) {
  const { root, model, props, send } = self;
  const { computer, computers, connections, isPrimary, inArchive, chatId } =
    props;
  const { computerId, name } = computer;
  const [naming, setNaming] = useState<ChatSeen | null>(null);
  const [isNaming, setIsNaming] = useState(false);
  const chats = chatsListed(self);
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
        drawer: null,
        ...to,
      },
    });
  const openChat = (
    <TrailNext
      open={chatId !== null}
      onOpenChange={(isOpen) =>
        go({
          ...(isOpen && { chatId: props.justClosed }),
          ...within(inArchive),
        })
      }
    >
      {chat.length > 0 && chat}
    </TrailNext>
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
                <ListActions
                  archived={chatsArchived(self).length}
                  finished={chatsFinished(self).length}
                  onOpenArchive={() => go({ inArchive: true })}
                  onArchiveFinished={() =>
                    send({ _tag: 'ArchiveFinishedAsked' })
                  }
                />
              </Header>
            }
            dock={<ComposerSlot chatId={null} />}
          >
            {isPending && isHere && chats.length === 0 && <LoadingRows />}
            {isPending && !isHere && away !== null && chats.length === 0 && (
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
                computerId={computerId}
                chats={chats}
                open={chatId}
                unsentIn={(which) => unsentIn(self, which).at(-1) ?? null}
                agentOf={(agentId) => agentOf(self, agentId)}
                onOpen={(opened) => go({ chatId: opened })}
                onRename={(renamed) => {
                  setNaming(renamed);
                  setIsNaming(true);
                }}
                onArchive={(which) =>
                  send({ _tag: 'ArchiveAsked', chatId: which })
                }
              />
            )}
          </Page>
        </TrailScreen>
        {inArchive ? (
          <TrailNext onOpenChange={() => go({})}>
            <Trail>
              <TrailScreen name="Archived">{archived}</TrailScreen>
              {openChat}
            </Trail>
          </TrailNext>
        ) : (
          openChat
        )}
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
          removed === null || (removed._tag === 'Memory' && chatId !== null)
            ? null
            : removedLine(removed)
        }
        action={{
          label: 'Undo',
          onAction: () => send({ _tag: 'UndoAsked' }),
        }}
        onGone={() => send({ _tag: 'NoticeGone', notice: 'removed' })}
      />
      <StopFirst
        isOpen={model.stopsFirst !== null}
        onKeep={() => send({ _tag: 'KeepAsked' })}
        onStop={() => send({ _tag: 'StopAndArchiveAsked' })}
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
