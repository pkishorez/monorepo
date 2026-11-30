import type { ReactNode } from 'react';
import { MessageSquareIcon, SquarePenIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Sidebar, SidebarPanel } from '@kestack/web-platform/ui/blocks/sidebar';
import { StackBack, StackScreen } from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { canStart, type BotShape } from '../logic/shared/index.ts';
import { ChatsTrigger, useMedia, WIDE } from './shared/index.ts';

type BodyProps = ViewPropsOf<typeof BotShape> & {
  readonly chats: ReactNode;
  readonly chat: ReactNode;
  readonly newChat: ReactNode;
};

function Idle(self: BodyProps) {
  const { model, send } = self;
  const wide = useMedia(WIDE, true);
  const none = model.heard && model.instances.length === 0;
  return (
    <StackScreen swipe={wide} start={<ChatsTrigger />} title="Bot">
      <Empty className="min-h-[60dvh]">
        <EmptyIcon>
          <MessageSquareIcon aria-hidden />
        </EmptyIcon>
        <EmptyTitle>
          {none ? 'No Computer runs bot' : 'No chat open'}
        </EmptyTitle>
        <EmptyDescription className="max-w-[30ch]">
          {none
            ? 'Add bot to one of your Computers, then come back to chat with Claude Code there.'
            : 'Pick a chat from Chats, or start a new one with Claude Code on one of your Computers.'}
        </EmptyDescription>
        {!none && (
          <EmptyActions>
            <Button
              disabled={!canStart(self)}
              onClick={() =>
                send({ _tag: 'NewChatOpened', id: crypto.randomUUID() })
              }
            >
              New chat
            </Button>
          </EmptyActions>
        )}
      </Empty>
    </StackScreen>
  );
}

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  return (
    <Sidebar
      open={model.drawer}
      onOpenChange={(open) => send({ _tag: 'DrawerChanged', open })}
    >
      <div className="flex h-full min-h-0 w-full">
        <SidebarPanel
          aria-label="Chats"
          className="md:w-68 md:shrink-0 md:border-r-(length:--hairline) md:border-border"
        >
          <div className="flex shrink-0 items-center justify-between pt-[env(safe-area-inset-top)] pr-2 pl-4">
            <div className="flex h-13 w-full items-center justify-between">
              <h2 className="text-[17px] leading-[22px] font-semibold">
                Chats
              </h2>
              <Button
                variant="ghost"
                size="icon"
                aria-label="New chat"
                disabled={!canStart(self)}
                onClick={() =>
                  send({ _tag: 'NewChatOpened', id: crypto.randomUUID() })
                }
              >
                <SquarePenIcon aria-hidden />
              </Button>
            </div>
          </div>
          <nav
            aria-label="Chats by Instance"
            data-sidebar-scroll
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-3 pb-6"
          >
            {model.heard ? (
              self.chats
            ) : (
              <div aria-busy className="flex flex-col gap-3 px-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3.5 w-4/5" />
              </div>
            )}
          </nav>
          <div className="flex shrink-0 items-center justify-between border-t-(length:--hairline) border-border pr-2 pb-[env(safe-area-inset-bottom)] pl-1">
            <StackBack
              aria-label="Back to Connect"
              onUp={() => send({ _tag: 'UpAsked' })}
            >
              Connect
            </StackBack>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Settings"
              onClick={() => send({ _tag: 'SettingsAsked' })}
            >
              <span className="flex size-8 items-center justify-center rounded-full border border-border bg-muted text-[13px] font-semibold">
                {props.initial}
              </span>
            </Button>
          </div>
        </SidebarPanel>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {self.chat ?? <Idle {...self} />}
        </div>
      </div>
      {self.newChat}
    </Sidebar>
  );
}
