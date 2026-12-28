import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { AgentSeen, ChatSeen } from '../../../../../../replica/index.ts';
import { chatLine } from '../shared/index.ts';
import { ChatActions } from './shared/index.ts';

const DOTS = { Working: 'busy', Waiting: 'waiting', Resting: null } as const;

export function ChatRows({
  chats,
  open,
  isHere,
  agentOf,
  onOpen,
  onRename,
  onRemove,
}: {
  readonly chats: ReadonlyArray<ChatSeen>;
  readonly open: string | null;
  readonly isHere: boolean;
  readonly agentOf: (agentId: string) => AgentSeen | null;
  readonly onOpen: (chatId: string) => void;
  readonly onRename: (chat: ChatSeen) => void;
  readonly onRemove: (chatId: string) => void;
}) {
  return (
    <List aria-label="Chats" navigable className="pt-2">
      {chats.map((chat) => {
        const { chatId, title, status, saidAt } = chat;
        const tone = DOTS[status];
        return (
          <ListItem key={chatId}>
            <ContextMenu
              label={title}
              items={
                <ChatActions
                  isOff={!isHere}
                  onRename={() => onRename(chat)}
                  onRemove={() => onRemove(chatId)}
                />
              }
            >
              <button
                type="button"
                {...ROW_DATA}
                aria-current={chatId === open ? 'page' : undefined}
                className={rowClass({ lines: 2 })}
                onClick={() => onOpen(chatId)}
              >
                <ListText>
                  <ListTitle>{title}</ListTitle>
                  <ListCaption>
                    {chatLine(chat, agentOf(chat.agentId))}
                  </ListCaption>
                </ListText>
                {tone === null ? (
                  <Freshness
                    at={saidAt}
                    className="shrink-0 text-caption text-muted-foreground"
                  />
                ) : (
                  <StatusDot tone={tone} />
                )}
              </button>
            </ContextMenu>
          </ListItem>
        );
      })}
    </List>
  );
}

export function LoadingChats() {
  return (
    <List aria-hidden className="pt-2">
      {[0, 1, 2].map((key) => (
        <ListItem key={key}>
          <div className={rowClass({ lines: 2, press: false })}>
            <span className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-20" />
            </span>
          </div>
        </ListItem>
      ))}
    </List>
  );
}
