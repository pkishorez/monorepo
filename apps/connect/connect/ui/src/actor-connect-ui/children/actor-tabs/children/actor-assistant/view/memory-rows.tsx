import { useState } from 'react';
import { PencilIcon, Trash2Icon } from 'lucide-react';
import { LONGEST_MEMORY } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import {
  List,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Textarea } from '@kestack/web-platform/ui/components/input';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import type { MemorySeen } from '../../../../../../replica/index.ts';

export function MemoryRows({
  computer,
  memories,
  isHere,
  onChange,
  onForget,
}: {
  readonly computer: string;
  readonly memories: ReadonlyArray<MemorySeen>;
  readonly isHere: boolean;
  readonly onChange: (memory: MemorySeen) => void;
  readonly onForget: (memoryId: string) => void;
}) {
  return (
    <>
      <p className="pt-3 pb-1 text-caption text-pretty text-muted-foreground">
        Every new chat on {computer} starts with these.
      </p>
      <List aria-label="Memory" navigable>
        {memories.map((memory) => (
          <MemoryRow
            key={memory.memoryId}
            text={memory.text}
            isHere={isHere}
            onChange={(text) => onChange({ ...memory, text })}
            onForget={() => onForget(memory.memoryId)}
          />
        ))}
      </List>
    </>
  );
}

function MemoryRow({
  text,
  isHere,
  onChange,
  onForget,
}: {
  readonly text: string;
  readonly isHere: boolean;
  readonly onChange: (text: string) => void;
  readonly onForget: () => void;
}) {
  const [isEditing, setEditing] = useState(false);
  return (
    <ListItem>
      <ContextMenu
        label={text}
        items={
          <>
            <MenuItem disabled={!isHere} onClick={() => setEditing(true)}>
              <PencilIcon aria-hidden /> Edit
            </MenuItem>
            <MenuItem destructive disabled={!isHere} onClick={onForget}>
              <Trash2Icon aria-hidden /> Forget
            </MenuItem>
          </>
        }
      >
        <button
          type="button"
          {...ROW_DATA}
          className={rowClass()}
          disabled={!isHere}
          onClick={() => setEditing(true)}
        >
          <span className="line-clamp-3 min-w-0 flex-1 text-control text-pretty wrap-anywhere">
            {text}
          </span>
        </button>
      </ContextMenu>
      <Dialog phone="top" open={isEditing} onOpenChange={setEditing}>
        <DialogContent>
          <Edit
            text={text}
            onSave={(typed) => {
              if (typed !== text) onChange(typed);
              setEditing(false);
            }}
            onForget={() => {
              setEditing(false);
              onForget();
            }}
          />
        </DialogContent>
      </Dialog>
    </ListItem>
  );
}

function Edit({
  text,
  onSave,
  onForget,
}: {
  readonly text: string;
  readonly onSave: (text: string) => void;
  readonly onForget: () => void;
}) {
  const [typed, setTyped] = useState(text);
  const isEmpty = typed.trim() === '';
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isEmpty) onSave(typed.trim());
      }}
    >
      <DialogTitle>Edit memory</DialogTitle>
      <Field>
        <FieldLabel>Every new chat knows</FieldLabel>
        <Textarea
          rows={3}
          value={typed}
          maxLength={LONGEST_MEMORY}
          onChange={(event) => setTyped(event.currentTarget.value)}
        />
      </Field>
      <DialogActions>
        <Button type="button" variant="destructive" onClick={onForget}>
          Forget
        </Button>
        <Button type="submit" disabled={isEmpty}>
          Save
        </Button>
      </DialogActions>
    </form>
  );
}
