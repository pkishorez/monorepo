import {
  List,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { savingClass } from '@kestack/web-platform/ui/blocks/saving';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AgentSeen, ChatSeen } from '../../../../../../replica/index.ts';
import { chatLine } from '../shared/index.ts';
import type { Unsent } from '../shared/index.ts';
import { about } from '../../../shared/index.ts';
import { RowSaving, SavingRow, useUnsaid } from '../../../view/shared/index.ts';
import { ChatActions } from './shared/index.ts';

const DOTS = { Working: 'busy', Waiting: 'waiting', Resting: null } as const;

const savingOf = (unsent: Unsent | null) => {
  if (unsent === null) return 'saved';
  return unsent.saving === 'waiting' && unsent.why !== ''
    ? 'failed'
    : unsent.saving;
};

export function ChatRows({
  computerId,
  chats,
  open,
  unsentIn,
  agentOf,
  onOpen,
  onRename,
  onRemove,
}: {
  readonly computerId: string;
  readonly chats: ReadonlyArray<ChatSeen>;
  readonly open: string | null;
  readonly unsentIn: (chatId: string) => Unsent | null;
  readonly agentOf: (agentId: string) => AgentSeen | null;
  readonly onOpen: (chatId: string) => void;
  readonly onRename: (chat: ChatSeen) => void;
  readonly onRemove: (chatId: string) => void;
}) {
  return (
    <List aria-label="Chats" navigable>
      {chats.map((chat) => {
        const { chatId, title } = chat;
        const unsent = unsentIn(chatId);
        return (
          <ListItem key={chatId} divider="none">
            <SavingRow about={about.chat(computerId, chatId)} name={title}>
              <ContextMenu
                label={title}
                items={
                  <ChatActions
                    isOff={unsent !== null}
                    onRename={() => onRename(chat)}
                    onRemove={() => onRemove(chatId)}
                  />
                }
              >
                <ChatRow
                  chat={chat}
                  about={about.chat(computerId, chatId)}
                  isOpen={chatId === open}
                  saving={savingOf(unsent)}
                  line={chatLine(
                    unsent === null ? chat : { ...chat, status: 'Resting' },
                    agentOf(chat.agentId),
                  )}
                  onOpen={() => onOpen(chatId)}
                />
              </ContextMenu>
            </SavingRow>
          </ListItem>
        );
      })}
    </List>
  );
}

function ChatRow({
  chat: { chatId, title, status, saidAt },
  about,
  isOpen,
  saving,
  line,
  onOpen,
}: {
  readonly chat: ChatSeen;
  readonly about: string;
  readonly isOpen: boolean;
  readonly saving: ReturnType<typeof savingOf>;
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
      className={cn(
        rowClass({ lines: 2 }),
        'py-2.75 pointer-fine:py-2',
        savingClass(saving === 'waiting' ? 'queued' : saving),
      )}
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
      {saving === 'saved' && <RowSaving about={about} />}
      {saving === 'queued' ? (
        <span className="shrink-0 text-label text-muted-foreground">
          In queue
        </span>
      ) : saving === 'waiting' ? (
        <span className="shrink-0 text-label text-muted-foreground">
          Uploading
        </span>
      ) : saving === 'failed' ? (
        <span className="shrink-0 text-label text-destructive">Not sent</span>
      ) : tone === null ? (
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
