import { useState } from 'react';
import { CalendarClockIcon, Trash2Icon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import type {
  ChatSeen,
  ScheduleChange,
  ScheduleSeen,
} from '../../../../../../replica/index.ts';
import { scheduleLine } from '../shared/index.ts';
import { WhenDrawer } from './shared/index.ts';

export function ScheduledRows({
  schedules,
  chats,
  isHere,
  onOpen,
  onChange,
  onRemove,
}: {
  readonly schedules: ReadonlyArray<ScheduleSeen>;
  readonly chats: ReadonlyArray<ChatSeen>;
  readonly isHere: boolean;
  readonly onOpen: (chatId: string) => void;
  readonly onChange: (scheduleId: string, change: ScheduleChange) => void;
  readonly onRemove: (scheduleId: string) => void;
}) {
  return (
    <List aria-label="Scheduled" navigable>
      {schedules.map((schedule) => (
        <ScheduledRow
          key={schedule.scheduleId}
          schedule={schedule}
          isHere={isHere}
          onOpen={
            chats.some(({ chatId }) => chatId === schedule.chatId)
              ? () => onOpen(schedule.chatId)
              : null
          }
          onChange={(change) => onChange(schedule.scheduleId, change)}
          onRemove={() => onRemove(schedule.scheduleId)}
        />
      ))}
    </List>
  );
}

function ScheduledRow({
  schedule,
  isHere,
  onOpen,
  onChange,
  onRemove,
}: {
  readonly schedule: ScheduleSeen;
  readonly isHere: boolean;
  readonly onOpen: (() => void) | null;
  readonly onChange: (change: ScheduleChange) => void;
  readonly onRemove: () => void;
}) {
  const [isChanging, setChanging] = useState(false);
  const { what, when, state } = schedule;
  return (
    <ListItem className="flex items-center">
      <ContextMenu
        label={what}
        className="min-w-0 flex-1"
        items={
          <>
            <MenuItem disabled={!isHere} onClick={() => setChanging(true)}>
              <CalendarClockIcon aria-hidden /> Change
            </MenuItem>
            <MenuItem destructive disabled={!isHere} onClick={onRemove}>
              <Trash2Icon aria-hidden /> Remove
            </MenuItem>
          </>
        }
      >
        <button
          type="button"
          {...ROW_DATA}
          className={rowClass({ lines: 2 })}
          disabled={onOpen === null && !isHere}
          onClick={onOpen ?? (() => setChanging(true))}
        >
          <ListText>
            <ListTitle>{what}</ListTitle>
            <ListCaption>{scheduleLine(schedule)}</ListCaption>
          </ListText>
        </button>
      </ContextMenu>
      <Switch
        aria-label={what}
        className="mx-(--gutter) shrink-0"
        checked={state === 'On'}
        disabled={!isHere}
        onCheckedChange={(isOn) => onChange({ isOn })}
      />
      <WhenDrawer
        isOpen={isChanging}
        what={what}
        when={when}
        saveLabel="Save"
        onClose={() => setChanging(false)}
        onSave={(chosen) => onChange({ when: chosen })}
        onRemove={onRemove}
      />
    </ListItem>
  );
}
