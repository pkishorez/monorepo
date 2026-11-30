import { useEffect, useRef } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { keyOf } from '../logic/shared/index.ts';
import type { Chat as Stored } from '../logic/shared/index.ts';

export type Chat = Stored & { readonly computer: string };

type ChatListProps = {
  readonly chats: ReadonlyArray<Chat>;
  readonly problem: string | null;
  readonly waiting: boolean;
  readonly opened: string | null;
  readonly left: string | null;
  readonly titleOf: (chat: Chat) => string;
  readonly computerOf: (chat: Chat) => string;
  readonly whenOf: (chat: Chat) => string;
  readonly onOpen: (chat: Chat) => void;
};

function Rows() {
  return (
    <ul aria-hidden className="flex flex-col gap-1 pt-2">
      {[0, 1, 2, 3].map((each) => (
        <li key={each} className="flex h-16 flex-col justify-center gap-2 px-3">
          <Skeleton className="h-3.5 w-3/4" />
          <Skeleton className="h-3 w-1/3" />
        </li>
      ))}
    </ul>
  );
}

function Answering() {
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-foreground">
      <span
        aria-hidden
        className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse"
      />
      Answering
    </span>
  );
}

export function ChatList(props: ChatListProps) {
  const rows = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    if (props.left !== null) rows.current.get(props.left)?.focus();
  }, [props.left]);
  if (props.waiting)
    return (
      <div aria-busy>
        <Rows />
      </div>
    );
  if (props.problem !== null)
    return (
      <p role="alert" className="text-body text-destructive">
        Couldn’t load your chats: {props.problem}
      </p>
    );
  if (props.chats.length === 0)
    return (
      <Empty className="py-12">
        <EmptyTitle>No chats yet</EmptyTitle>
        <EmptyDescription>
          Each chat runs Claude Code on one of your Computers, with the MCPs you
          pick.
        </EmptyDescription>
      </Empty>
    );
  return (
    <ul className="-mx-3 flex min-h-0 flex-col gap-0.5 overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
      {props.chats.map((chat) => {
        const key = keyOf(chat);
        return (
          <li key={key}>
            <button
              type="button"
              ref={(node) => {
                if (node === null) rows.current.delete(key);
                else rows.current.set(key, node);
              }}
              aria-current={props.opened === key ? 'true' : undefined}
              onClick={() => props.onOpen(chat)}
              className="flex min-h-16 w-full touch-manipulation items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-accent aria-[current=true]:bg-accent"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-baseline gap-3">
                  <span className="min-w-0 flex-1 truncate text-label">
                    {props.titleOf(chat)}
                  </span>
                  <time
                    dateTime={new Date(chat.createdAt).toISOString()}
                    className="shrink-0 text-caption text-muted-foreground tabular-nums"
                  >
                    {props.whenOf(chat)}
                  </time>
                </span>
                <span className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate text-caption text-muted-foreground">
                    {props.computerOf(chat)}
                  </span>
                  {chat.state === 'running' && <Answering />}
                  {chat.state === 'failed' && (
                    <span className="text-caption text-destructive">
                      Stopped
                    </span>
                  )}
                </span>
              </span>
              <ChevronRightIcon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground md:hidden"
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
