import { Trash2Icon, UndoIcon } from 'lucide-react';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import {
  List,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { SwipeRow } from '@kestack/web-platform/ui/blocks/swipe-row';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import type { ChatSeen } from '../../../../../../../../replica/index.ts';
import { about } from '../../../../../shared/index.ts';
import { RowSaving, SavingRow } from '../../../../../view/shared/index.ts';

export function Rows({
  computerId,
  chats,
  open,
  onOpen,
  onBringBack,
  onDelete,
}: {
  readonly computerId: string;
  readonly chats: ReadonlyArray<ChatSeen>;
  readonly open: string | null;
  readonly onOpen: (chatId: string) => void;
  readonly onBringBack: (chatId: string) => void;
  readonly onDelete: (chatId: string) => void;
}) {
  return (
    <List aria-label="Archived chats" navigable>
      {chats.map(({ chatId, title, saidAt }) => (
        <ListItem key={chatId} divider="none">
          <SavingRow about={about.chat(computerId, chatId)} name={title}>
            <SwipeRow onSwipe={() => onDelete(chatId)}>
              <ContextMenu
                label={title}
                items={
                  <>
                    <MenuItem onClick={() => onBringBack(chatId)}>
                      <UndoIcon aria-hidden /> Bring back
                    </MenuItem>
                    <MenuItem destructive onClick={() => onDelete(chatId)}>
                      <Trash2Icon aria-hidden /> Delete
                    </MenuItem>
                  </>
                }
              >
                <button
                  type="button"
                  {...ROW_DATA}
                  aria-current={chatId === open ? 'page' : undefined}
                  className={rowClass()}
                  onClick={() => onOpen(chatId)}
                >
                  <ListText>
                    <ListTitle>{title}</ListTitle>
                  </ListText>
                  <RowSaving about={about.chat(computerId, chatId)} />
                  <Freshness
                    at={saidAt}
                    className="shrink-0 text-caption text-muted-foreground"
                  />
                </button>
              </ContextMenu>
            </SwipeRow>
          </SavingRow>
        </ListItem>
      ))}
    </List>
  );
}
