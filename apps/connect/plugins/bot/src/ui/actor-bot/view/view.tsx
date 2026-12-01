import type { ReactNode } from 'react';
import { MessageSquareIcon, SquarePenIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { useShell } from '@kestack/web-platform/ui/blocks/shell';
import {
  Sidebar,
  SidebarHeader,
  SidebarPanel,
} from '@kestack/web-platform/ui/blocks/sidebar';
import {
  StackBack,
  StackScreen,
  useShortcut,
  useStack,
  useWide,
} from '@kestack/web-platform/ui/blocks/stack';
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
import { ChatsTrigger } from './shared/index.ts';

type BodyProps = ViewPropsOf<typeof BotShape> & {
  readonly chats: ReactNode;
  readonly chat: ReactNode;
  readonly newChat: ReactNode;
};

type IdleProps = {
  readonly none: boolean;
  readonly startable: boolean;
  readonly onNewChat: () => void;
};

function Idle({ none, startable, onNewChat }: IdleProps) {
  const wide = useWide();
  return (
    <StackScreen
      scroll={false}
      swipe={wide}
      start={<ChatsTrigger />}
      title="Bot"
    >
      <Empty className="flex-1">
        <EmptyIcon>
          <MessageSquareIcon aria-hidden />
        </EmptyIcon>
        <EmptyTitle>{none ? 'No Computer runs bot' : 'Pick a chat'}</EmptyTitle>
        <EmptyDescription className="max-w-[30ch]">
          {none
            ? 'Add bot to one of your Computers, then come back to chat with Claude Code there.'
            : 'Or start a new one with Claude Code on one of your Computers.'}
        </EmptyDescription>
        {!none && (
          <EmptyActions>
            <Button disabled={!startable} onClick={onNewChat}>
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
  const wide = useWide();
  const { nav } = useShell();
  const below = useStack()?.isBelow ?? false;
  const startable = canStart(self);
  const newChat = () =>
    send({ _tag: 'NewChatOpened', id: crypto.randomUUID() });
  useShortcut('n', newChat, startable && !below);
  return (
    <Sidebar
      breakpoint="lg"
      open={model.drawer}
      onOpenChange={(open) => send({ _tag: 'DrawerChanged', open })}
    >
      <div className="flex h-full min-h-0 w-full">
        <SidebarPanel
          aria-label="Chats"
          className="lg:w-80 lg:shrink-0 lg:border-r-(length:--hairline) lg:border-border xl:w-90"
        >
          <div className="shrink-0 pt-[env(safe-area-inset-top)]">
            <SidebarHeader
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
              Chats
            </SidebarHeader>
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
          {!nav && (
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
                <span className="flex size-8 items-center justify-center rounded-full border border-border bg-muted text-caption font-semibold">
                  {props.initial}
                </span>
              </Button>
            </div>
          )}
        </SidebarPanel>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {self.chat ?? (
            <Idle
              none={model.heard && model.instances.length === 0}
              startable={startable}
              onNewChat={newChat}
            />
          )}
        </div>
      </div>
      {self.newChat}
    </Sidebar>
  );
}
