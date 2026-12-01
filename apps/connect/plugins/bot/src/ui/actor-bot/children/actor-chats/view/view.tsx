import type { MouseEvent } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router, useRouter } from '@kestack/kabuki/routing';
import { freshness } from '@kestack/web-platform/ui/blocks/freshness';
import {
  SidebarLink,
  SidebarSection,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { chatRouteOf, openChatOf } from '../../../logic/shared/index.ts';
import {
  type ChatsShape,
  isListing,
  isOnline,
  sectionsOf,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ChatsShape>;

const whenOf = (at: number) => freshness(at).replace(' ago', '');

const plainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

export function Body(self: BodyProps) {
  const { send } = self;
  const listing = isListing(self);
  const open = openChatOf(useRouter().route);
  const replaces = open !== null;
  return (
    <div className="flex flex-col gap-6">
      {sectionsOf(self, open).map((section) => (
        <SidebarSection
          key={section.key}
          title={
            <span className="flex items-center gap-2">
              <StatusDot tone={section.tone} stale={section.stale} />
              <span className="truncate">{section.computerName}</span>
            </span>
          }
          path={section.path}
        >
          {listing && section.ready && section.chats.length === 0 && (
            <li aria-hidden className="flex flex-col gap-3 py-2 pl-4">
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-3.5 w-3/5" />
            </li>
          )}
          {!listing && section.chats.length === 0 && (
            <li className="py-2 pr-2 pl-4 text-caption text-muted-foreground">
              {!isOnline(self)
                ? 'No chats saved on this phone.'
                : section.ready
                  ? 'No chats yet.'
                  : 'Its chats show once it’s ready.'}
            </li>
          )}
          {section.chats.map((chat) => (
            <SidebarLink
              key={chat.id}
              current={chat.current}
              render={
                <Router.Link
                  to={chatRouteOf({ key: section.key, chat: chat.id })}
                />
              }
              onClick={(event: MouseEvent) => {
                if (!replaces || !plainClick(event)) return;
                event.preventDefault();
                if (!chat.current)
                  send({ _tag: 'Picked', key: section.key, chat: chat.id });
              }}
              className="w-full gap-3 text-left"
            >
              <span className="min-w-0 flex-1 truncate">{chat.title}</span>
              <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                {chat.running ? 'answering' : whenOf(chat.lastActivity)}
              </span>
            </SidebarLink>
          ))}
        </SidebarSection>
      ))}
    </div>
  );
}
