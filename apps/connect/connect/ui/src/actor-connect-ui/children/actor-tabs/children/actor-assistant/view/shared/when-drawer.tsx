import { useState } from 'react';
import {
  WEEKDAYS,
  whenLine,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { Repeat } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import type { When } from '../../../../../../../replica/index.ts';
import {
  dayOptions,
  draftFor,
  REPEATS,
  timeOptions,
  whenInDraft,
} from '../../shared/index.ts';

interface Changing {
  readonly what: string;
  readonly when: When;
  readonly saveLabel: string;
  readonly onSave: (when: When) => void;
  readonly onRemove?: () => void;
}

export function WhenDrawer({
  isOpen,
  onClose,
  ...changing
}: Changing & {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent>
        <Draft
          {...changing}
          onSave={(when) => {
            changing.onSave(when);
            onClose();
          }}
          {...(changing.onRemove === undefined
            ? {}
            : {
                onRemove: () => {
                  changing.onRemove?.();
                  onClose();
                },
              })}
        />
      </DrawerContent>
    </Drawer>
  );
}

function Draft({ what, when, saveLabel, onSave, onRemove }: Changing) {
  const [now] = useState(() => new Date());
  const [draft, setDraft] = useState(() => draftFor(when, now));
  const { repeat, day, days, time } = draft;
  const chosen = whenInDraft(draft);
  return (
    <>
      <DrawerTitle>When</DrawerTitle>
      <DrawerDescription className="line-clamp-2 wrap-anywhere">
        {what}
      </DrawerDescription>
      <div className="flex flex-col gap-4 py-4">
        <Picker<Repeat>
          label="Repeat"
          options={REPEATS.map((value) => ({
            value,
            label: value,
          }))}
          chosen={repeat}
          onChoose={(picked) => setDraft({ ...draft, repeat: picked })}
        />
        {repeat === 'Once' && (
          <Picker
            label="Day"
            options={dayOptions(now, day)}
            chosen={day}
            onChoose={(picked) => setDraft({ ...draft, day: picked })}
          />
        )}
        {repeat === 'Every week' && (
          <div className="flex flex-col gap-2">
            <Select
              multiple
              items={WEEKDAYS.map((value) => ({ value, label: value }))}
              value={WEEKDAYS.filter((one) => days.includes(one))}
              onValueChange={(picked) => {
                if (picked.length > 0) setDraft({ ...draft, days: picked });
              }}
            >
              <SelectLabel>Days</SelectLabel>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEEKDAYS.map((one) => (
                  <SelectItem key={one} value={one}>
                    {one}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <Picker
          label="Time"
          options={timeOptions(time).map((value) => ({ value, label: value }))}
          chosen={time}
          onChoose={(picked) => setDraft({ ...draft, time: picked })}
        />
        <p className="text-caption text-pretty text-muted-foreground tabular-nums">
          {whenLine(chosen)}. You can also just say it in the chat, such as
          “make it 7:30”.
        </p>
      </div>
      <DrawerActions>
        {onRemove !== undefined && (
          <Button variant="destructive" onClick={onRemove}>
            Remove
          </Button>
        )}
        <Button onClick={() => onSave(chosen)}>{saveLabel}</Button>
      </DrawerActions>
    </>
  );
}

function Picker<T extends string>({
  label,
  options,
  chosen,
  onChoose,
}: {
  readonly label: string;
  readonly options: ReadonlyArray<{
    readonly value: T;
    readonly label: string;
  }>;
  readonly chosen: T;
  readonly onChoose: (picked: T) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Select
        items={[...options]}
        value={chosen}
        onValueChange={(picked) => {
          if (picked !== null) onChoose(picked);
        }}
      >
        <SelectLabel>{label}</SelectLabel>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((one) => (
            <SelectItem key={one.value} value={one.value}>
              {one.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
