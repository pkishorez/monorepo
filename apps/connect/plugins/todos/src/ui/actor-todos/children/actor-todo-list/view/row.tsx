import { XIcon } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import {
  ListCaption,
  ListCheck,
  ListItem,
  ListText,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { SwipeRow } from '@kestack/web-platform/recipes/swipe-row';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import type { Shown } from '../logic/shared/index.ts';

const CHECKBOX = 'button[role="checkbox"]';

const focusBeside = (row: HTMLElement) => {
  const item = row.closest('li');
  const beside = item?.nextElementSibling ?? item?.previousElementSibling;
  beside?.querySelector<HTMLElement>(CHECKBOX)?.focus();
};

export function Row({
  todo,
  returned,
  onMark,
  onRemove,
}: {
  readonly todo: Shown;
  readonly returned: number;
  readonly onMark: (done: boolean) => void;
  readonly onRemove: () => void;
}) {
  const removeOn = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (!todo.writable) return;
    event.preventDefault();
    focusBeside(event.currentTarget);
    onRemove();
  };
  return (
    <ListItem
      key={`${todo.id}-${returned}`}
      divider="check"
      className="before:z-1"
    >
      <SwipeRow
        direction="left"
        enabled={todo.writable}
        sounds={false}
        label={
          <>
            <XIcon aria-hidden /> Remove
          </>
        }
        onSwipe={onRemove}
        className="rounded-none"
      >
        <div
          onKeyDown={removeOn}
          className={`group/row ${rowClass({ lines: 2, press: false })}`}
        >
          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 has-data-disabled:cursor-default">
            <ListCheck line="body">
              <Checkbox
                checked={todo.done}
                disabled={!todo.writable}
                onCheckedChange={(checked) => onMark(checked === true)}
              />
            </ListCheck>
            <ListText>
              <span
                className={
                  todo.done
                    ? 'text-control wrap-anywhere text-muted-foreground line-through decoration-border'
                    : 'text-control wrap-anywhere'
                }
              >
                {todo.title}
              </span>
              <ListCaption>
                {todo.where}
                {!todo.writable && (
                  <>
                    <span aria-hidden> · </span>
                    read-only
                  </>
                )}
              </ListCaption>
            </ListText>
          </label>
          <span className="flex items-center self-center transition-opacity duration-150 ease-out pointer-fine:opacity-0 pointer-fine:group-focus-within/row:opacity-100 pointer-fine:group-hover/row:opacity-100">
            <Button
              variant="quiet"
              size="icon-sm"
              flush="end"
              aria-label={`Remove ${todo.title}`}
              disabled={!todo.writable}
              onClick={onRemove}
            >
              <XIcon aria-hidden />
            </Button>
          </span>
        </div>
      </SwipeRow>
    </ListItem>
  );
}
