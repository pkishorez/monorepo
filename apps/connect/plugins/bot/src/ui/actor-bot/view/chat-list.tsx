import { useEffect, useRef } from 'react';
import { MessageSquareIcon, PlusIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@kestack/web-platform/ui-deprecated/components/empty';
import { Skeleton } from '@kestack/web-platform/ui-deprecated/components/skeleton';
import { keyOf } from '../logic/shared/index.ts';
import type { Session } from '../logic/shared/index.ts';

export type Chat = Session & { readonly computer: string };

type ChatListProps = {
  readonly chats: ReadonlyArray<Chat>;
  readonly problem: string | null;
  readonly waiting: boolean;
  readonly opened: string | null;
  readonly left: string | null;
  readonly canStart: boolean;
  readonly starting: boolean;
  readonly titleOf: (chat: Chat) => string;
  readonly computerOf: (chat: Chat) => string;
  readonly whenOf: (chat: Chat) => string;
  readonly onOpen: (chat: Chat) => void;
  readonly onNew: () => void;
};

function Rows() {
  return (
    <ul aria-hidden className="flex flex-col gap-1">
      {[0, 1, 2, 3].map((each) => (
        <li key={each} className="flex h-15 flex-col justify-center gap-2 px-3">
          <Skeleton className="h-3.5 w-3/4" />
          <Skeleton className="h-3 w-1/3" />
        </li>
      ))}
    </ul>
  );
}

function Running() {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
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
  if (props.waiting) return <Rows />;
  if (props.problem !== null)
    return (
      <p role="alert" className="px-3 text-sm text-destructive">
        Couldn’t load your chats: {props.problem}
      </p>
    );
  if (props.chats.length === 0)
    return (
      <Empty className="flex-none p-6">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageSquareIcon aria-hidden />
          </EmptyMedia>
          <EmptyTitle>No chats yet</EmptyTitle>
          <EmptyDescription>
            Each chat runs Claude Code on one of your Computers, with the MCPs
            you pick.
          </EmptyDescription>
        </EmptyHeader>
        {!props.starting && (
          <EmptyContent>
            <Button
              onClick={props.onNew}
              disabled={!props.canStart}
              className="touch-manipulation pointer-coarse:h-11"
            >
              <PlusIcon aria-hidden /> New chat
            </Button>
          </EmptyContent>
        )}
      </Empty>
    );
  return (
    <ul className="-mx-1 flex min-h-0 flex-col gap-0.5 overflow-y-auto px-1 py-1">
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
              className="flex min-h-15 w-full touch-manipulation flex-col gap-1 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-[current=true]:bg-muted"
            >
              <span className="flex w-full items-baseline gap-3">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {props.titleOf(chat)}
                </span>
                <time
                  dateTime={new Date(chat.createdAt).toISOString()}
                  className="shrink-0 text-xs text-muted-foreground tabular-nums"
                >
                  {props.whenOf(chat)}
                </time>
              </span>
              <span className="flex w-full items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                  {props.computerOf(chat)}
                </span>
                {chat.state === 'running' && <Running />}
                {chat.state === 'failed' && (
                  <span className="text-xs text-destructive">Stopped</span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
