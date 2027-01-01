import {
  List,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AgentSeen, ChatSeen } from '../../../../../../replica/index.ts';
import { chatLine } from '../shared/index.ts';
import { useUnsaid } from '../../../view/shared/index.ts';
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
    <List aria-label="Chats" navigable>
      {chats.map((chat) => {
        const { chatId, title } = chat;
        return (
          <ListItem key={chatId} divider="none">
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
              <ChatRow
                chat={chat}
                isOpen={chatId === open}
                line={chatLine(chat, agentOf(chat.agentId))}
                onOpen={() => onOpen(chatId)}
              />
            </ContextMenu>
          </ListItem>
        );
      })}
    </List>
  );
}

function ChatRow({
  chat: { chatId, title, status, saidAt },
  isOpen,
  line,
  onOpen,
}: {
  readonly chat: ChatSeen;
  readonly isOpen: boolean;
  readonly line: string;
  readonly onOpen: () => void;
}) {
  const { isListening, notSent } = useUnsaid(chatId);
  const tone = DOTS[status];
  return (
    <button
      type="button"
      {...ROW_DATA}
      aria-current={isOpen ? 'page' : undefined}
      className={cn(rowClass({ lines: 2 }), 'py-2.75 pointer-fine:py-2')}
      onClick={onOpen}
    >
      <ListText>
        <ListTitle>{title}</ListTitle>
        <span className="truncate text-label font-normal text-muted-foreground">
          {isListening ? (
            <span className="text-foreground">Listening…</span>
          ) : notSent === '' ? (
            line
          ) : (
            <>
              <span className="font-medium text-foreground">Not sent</span>{' '}
              {notSent}
            </>
          )}
        </span>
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
  );
}
