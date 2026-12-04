import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import {
  NestedGroup,
  NestedItem,
  NestedNote,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { chatRouteOf } from '../../../logic/shared/index.ts';
import {
  type ChatsShape,
  isListing,
  isOnline,
  sectionsOf,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ChatsShape>;

const whenOf = (at: number) => freshness(at).replace(' ago', '');

export function Body(self: BodyProps) {
  const listing = isListing(self);
  return sectionsOf(self).map((section) => (
    <NestedGroup
      key={section.key}
      title={
        <>
          <StatusDot tone={section.tone} stale={section.stale} />
          <span className="min-w-0 flex-1 truncate">
            {section.computerName}{' '}
            <span className="text-muted-foreground/70">/</span> {section.name}
          </span>
          {section.suffix !== '' && (
            <span className="shrink-0 font-normal">{section.suffix}</span>
          )}
        </>
      }
    >
      {listing && section.ready && section.chats.length === 0 && (
        <div aria-hidden className="flex flex-col gap-3 px-2 py-2">
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-3.5 w-3/5" />
        </div>
      )}
      {!listing && section.chats.length === 0 && (
        <NestedNote>
          {!isOnline(self)
            ? 'No chats saved on this phone.'
            : section.ready
              ? 'No chats yet.'
              : 'Its chats show once it’s ready.'}
        </NestedNote>
      )}
      {section.chats.map((chat) => (
        <NestedItem
          key={chat.id}
          current={chat.current}
          link={
            <Router.Link
              to={chatRouteOf({ key: section.key, chat: chat.id })}
            />
          }
          end={chat.running ? 'answering' : whenOf(chat.lastActivity)}
        >
          {chat.title}
        </NestedItem>
      ))}
    </NestedGroup>
  ));
}
