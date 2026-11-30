import type { ReactNode } from 'react';
import { MessageSquareIcon, PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { GestureZone } from '@kestack/use-gesture';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  ago,
  chatTitleOf,
  leftChatOf,
  nameOf,
  offlineOf,
  openedOf,
  reachableIds,
  waitsOnChats,
} from '../logic/shared/index.ts';
import type { BotShape } from '../logic/shared/index.ts';
import { ChatList } from './chat-list.tsx';
import { PanelSwipe } from './panel-swipe.tsx';
import type { Chat } from './chat-list.tsx';

type BodyProps = ViewPropsOf<typeof BotShape> & {
  readonly chats: ReadonlyArray<Chat> | undefined;
  readonly chatsProblem: string | null | undefined;
  readonly listing: boolean | undefined;
  readonly newChat: ReactNode;
  readonly chat: ReactNode;
};

const SCREEN = 'h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] min-h-[26rem]';

export function Body(self: BodyProps) {
  const { model, send, chats } = self;
  if (model.heard && model.computers.length === 0)
    return (
      <p className="pt-4 text-body text-muted-foreground">
        No Computer runs bot yet. Turn it on for one of your Computers, then
        come back to chat.
      </p>
    );
  const chatting = self._tag === 'Chatting';
  const canStart = reachableIds(self).length > 0;
  const offline = offlineOf(self);
  const waiting = waitsOnChats(self, self.listing);
  const now = Date.now();
  const newChat = () =>
    send({ _tag: 'NewChatOpened', id: crypto.randomUUID() });
  const back = leftChatOf(self, chats ?? []);
  return (
    <GestureZone className={SCREEN}>
      <PanelSwipe
        shown={self._tag}
        onRight={chatting ? () => send({ _tag: 'ChatClosed' }) : null}
        onLeft={
          self._tag === 'Browsing' && back !== null
            ? () =>
                send({
                  _tag: 'ChatOpened',
                  computer: back.computer,
                  session: back.id,
                })
            : null
        }
        className="grid h-full min-w-0 grid-cols-[minmax(0,1fr)] md:grid-cols-[17rem_minmax(0,1fr)] md:gap-6"
      >
        <aside
          aria-label="Chats"
          className={
            chatting
              ? 'hidden min-h-0 flex-col gap-2 pt-2 md:flex'
              : 'flex min-h-0 flex-col gap-2 pt-2'
          }
        >
          <div className="flex min-h-11 items-center justify-between gap-3">
            <h1 className="text-title">Chats</h1>
            <Button onClick={newChat} disabled={!canStart || waiting}>
              <PlusIcon aria-hidden /> New chat
            </Button>
          </div>
          {offline.length > 0 && (
            <p className="text-caption text-pretty text-muted-foreground">
              {offline.map((each) => each.name).join(', ')}{' '}
              {offline.length === 1 ? 'is' : 'are'} offline.{' '}
              {canStart
                ? 'Their chats show again once they’re back.'
                : 'Chats start once one is back.'}
            </p>
          )}
          <ChatList
            chats={chats ?? []}
            problem={self.chatsProblem ?? null}
            waiting={waiting}
            opened={openedOf(self)}
            left={model.left}
            titleOf={chatTitleOf}
            computerOf={(chat) => nameOf(self, chat.computer)}
            whenOf={(chat) => ago(chat.createdAt, now)}
            onOpen={(chat) =>
              send({
                _tag: 'ChatOpened',
                computer: chat.computer,
                session: chat.id,
              })
            }
          />
        </aside>
        <div
          className={
            chatting
              ? 'flex min-h-0 flex-col md:border-l md:border-border md:pl-6'
              : 'hidden min-h-0 md:flex md:flex-col md:border-l md:border-border md:pl-6'
          }
        >
          {self.chat ?? (
            <Empty className="flex-1">
              <EmptyIcon>
                <MessageSquareIcon aria-hidden />
              </EmptyIcon>
              <EmptyTitle>No chat open</EmptyTitle>
              <EmptyDescription>
                Open a chat from the list, or start a new one.
              </EmptyDescription>
            </Empty>
          )}
        </div>
        {self.newChat}
      </PanelSwipe>
    </GestureZone>
  );
}
