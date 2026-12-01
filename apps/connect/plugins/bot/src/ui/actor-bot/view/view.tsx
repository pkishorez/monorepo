import type { ReactNode } from 'react';
import { MessageSquareIcon, SquarePenIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { useRouter } from '@kestack/kabuki/routing';
import {
  StackBack,
  StackScreen,
  useShortcut,
  useStack,
  useStackPlace,
  useWide,
} from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  canStart,
  heardOf,
  listedOf,
  openChatOf,
  type BotShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof BotShape> & {
  readonly chat: ReactNode;
  readonly chats: ReactNode;
  readonly newChat: ReactNode;
};

export function Body(self: BodyProps) {
  if (self.chat !== null) return self.chat;
  return <Listing {...self} />;
}

function Listing(self: BodyProps) {
  const { send } = self;
  const wide = useWide();
  const place = useStackPlace();
  const below = useStack()?.isBelow ?? false;
  const beside = place === 'column' && openChatOf(useRouter().route) !== null;
  const startable = canStart(self);
  const newChat = () =>
    send({ _tag: 'NewChatOpened', id: crypto.randomUUID(), beside });
  useShortcut('n', newChat, startable && (!below || place === 'column'));
  const none = heardOf(self) && listedOf(self).length === 0;
  return (
    <StackScreen
      column
      start={
        <StackBack onUp={() => send({ _tag: 'UpAsked' })}>Connect</StackBack>
      }
      title="Chats"
      end={
        <Button
          variant="ghost"
          size="icon"
          aria-label="New chat"
          aria-keyshortcuts={wide ? 'n' : undefined}
          title={wide ? 'New chat (N)' : undefined}
          disabled={!startable}
          onClick={newChat}
        >
          <SquarePenIcon aria-hidden />
        </Button>
      }
    >
      {!heardOf(self) && (
        <div aria-busy className="flex flex-col gap-3 pt-3">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3.5 w-4/5" />
        </div>
      )}
      {none && (
        <Empty>
          <EmptyIcon>
            <MessageSquareIcon aria-hidden />
          </EmptyIcon>
          <EmptyTitle>No Computer runs bot</EmptyTitle>
          <EmptyDescription className="max-w-[30ch]">
            Add bot to one of your Computers, then come back to chat with Claude
            Code there.
          </EmptyDescription>
        </Empty>
      )}
      {self.chats !== null && (
        <nav aria-label="Chats by Instance" className="pt-3 pb-6">
          {self.chats}
        </nav>
      )}
      {self.newChat}
    </StackScreen>
  );
}
