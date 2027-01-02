import { ArchiveIcon } from 'lucide-react';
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
import { SwipeRow } from '@kestack/web-platform/ui/blocks/swipe-row';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AgentSeen, ChatSeen } from '../../../../../../replica/index.ts';
import { chatLine, isBusy } from '../shared/index.ts';
import type { Unsent } from '../shared/index.ts';
import { about } from '../../../shared/index.ts';
import { RowSaving, SavingRow, useUnsaid } from '../../../view/shared/index.ts';
import { ChatActions } from './shared/index.ts';

const MAKES_ROOM_CLASS =
  'pointer-fine:group-hover/chat:opacity-0 pointer-fine:group-has-[[data-archives]:focus-visible]/chat:opacity-0';

const toneOf = (chat: ChatSeen) => {
  if (chat.status === 'Waiting') return 'waiting';
  return isBusy(chat) ? 'busy' : null;
};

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
  onArchive,
}: {
  readonly computerId: string;
  readonly chats: ReadonlyArray<ChatSeen>;
  readonly open: string | null;
  readonly unsentIn: (chatId: string) => Unsent | null;
  readonly agentOf: (agentId: string) => AgentSeen | null;
  readonly onOpen: (chatId: string) => void;
  readonly onRename: (chat: ChatSeen) => void;
  readonly onArchive: (chatId: string) => void;
}) {
  return (
    <List aria-label="Chats" navigable>
      {chats.map((chat) => {
        const { chatId, title } = chat;
        const unsent = unsentIn(chatId);
        const archive = () => onArchive(chatId);
        return (
          <ListItem key={chatId} divider="none">
            <SavingRow about={about.chat(computerId, chatId)} name={title}>
              <SwipeRow
                tone="quiet"
                label={
                  <>
                    <ArchiveIcon aria-hidden /> Archive
                  </>
                }
                enabled={unsent === null}
                returns={isBusy(chat)}
                onSwipe={archive}
              >
                <ContextMenu
                  label={title}
                  className="group/chat relative"
                  items={
                    <ChatActions
                      isOff={unsent !== null}
                      onRename={() => onRename(chat)}
                      onArchive={archive}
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
                  {unsent === null && (
                    <Button
                      variant="ghost"
                      size="icon"
                      data-archives
                      aria-label={`Archive ${title}`}
                      className="absolute top-1/2 right-1 hidden -translate-y-1/2 opacity-0 group-hover/chat:opacity-100 focus-visible:opacity-100 pointer-fine:flex"
                      onClick={archive}
                    >
                      <ArchiveIcon aria-hidden />
                    </Button>
                  )}
                </ContextMenu>
              </SwipeRow>
            </SavingRow>
          </ListItem>
        );
      })}
    </List>
  );
}

function ChatRow({
  chat,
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
  const { chatId, title, saidAt } = chat;
  const { isListening, notSent } = useUnsaid(chatId);
  const tone = toneOf(chat);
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
          className={cn(
            MAKES_ROOM_CLASS,
            'shrink-0 text-caption text-muted-foreground',
          )}
        />
      ) : (
        <StatusDot tone={tone} className={MAKES_ROOM_CLASS} />
      )}
    </button>
  );
}
