import type { ReactNode } from 'react';
import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import {
  ago,
  chatTitleOf,
  nameOf,
  offlineOf,
  openedOf,
  reachableIds,
  waitsOnChats,
} from '../logic/shared/index.ts';
import type { BotShape } from '../logic/shared/index.ts';
import { ChatList } from './chat-list.tsx';
import type { Chat } from './chat-list.tsx';

type BodyProps = ViewPropsOf<typeof BotShape> & {
  readonly chats: ReadonlyArray<Chat> | undefined;
  readonly chatsProblem: string | null | undefined;
  readonly listing: boolean | undefined;
  readonly pane: ReactNode;
};

const tall = 'h-[calc(100dvh-7rem)] min-h-[26rem]';

export function Body(self: BodyProps) {
  const { model, send, chats } = self;
  if (model.heard && model.computers.length === 0)
    return (
      <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        No Computer runs bot yet. Turn it on for one of your Computers, then
        come back to chat.
      </p>
    );
  const browsing = self._tag === 'Browsing';
  const canStart = reachableIds(self).length > 0;
  const offline = offlineOf(self);
  const waiting = waitsOnChats(self, self.listing);
  const now = Date.now();
  const newChat = () =>
    send({ _tag: 'NewChatOpened', id: crypto.randomUUID() });
  return (
    <div className="grid gap-6 md:h-[calc(100dvh-8.5rem)] md:min-h-[30rem] md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside
        aria-label="Chats"
        className={`${browsing ? 'flex' : 'hidden md:flex'} min-h-0 flex-col gap-3`}
      >
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Chats</h1>
          {(waiting || (chats?.length ?? 0) > 0) && (
            <Button
              variant={browsing ? 'default' : 'outline'}
              onClick={newChat}
              disabled={!canStart || waiting}
              className="touch-manipulation pointer-coarse:h-11"
            >
              <PlusIcon aria-hidden /> New chat
            </Button>
          )}
        </div>
        {offline.length > 0 && (
          <p className="text-xs text-pretty text-muted-foreground">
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
          canStart={canStart}
          starting={self._tag === 'Starting'}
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
          onNew={newChat}
        />
      </aside>
      <div
        className={
          browsing
            ? 'hidden min-h-0 md:flex md:flex-col md:border-l md:border-border md:pl-6'
            : `flex ${tall} flex-col md:h-auto md:min-h-0 md:border-l md:border-border md:pl-6`
        }
      >
        {self.pane ?? (
          <div className="flex flex-1 items-center justify-center p-6 text-center">
            <p className="max-w-xs text-sm text-balance text-muted-foreground">
              Open a chat to see it here, or start a new one.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
