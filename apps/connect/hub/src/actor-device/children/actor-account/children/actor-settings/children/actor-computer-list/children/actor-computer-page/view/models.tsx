import { useState } from 'react';
import { CheckIcon, EllipsisIcon, PlusIcon } from 'lucide-react';
import type {
  Effort,
  ModelChoice,
} from '@kestack/connect-plugin-contract/shared';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { DialogClose } from '@kestack/web-platform/ui/components/dialog';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { ModelOption, ModelRow } from '../logic/shared/index.ts';
import {
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
  Sheet,
  useOpened,
} from '../../../../../../../view/shared/index.ts';
import { Sortable } from '../../../view/shared/index.ts';

const ITEM_CLASS =
  "relative rounded-control bg-background before:pointer-events-none before:absolute before:top-0 before:right-2 before:left-(--gutter) before:border-t-(length:--hairline) before:border-border before:content-[''] first:before:hidden";

export function Models({
  name,
  models,
  options,
  busy,
  onAdd,
  onSort,
  onEffort,
  onRemove,
}: {
  readonly name: string;
  readonly models: ReadonlyArray<ModelRow>;
  readonly options: ReadonlyArray<ModelOption>;
  readonly busy: boolean;
  readonly onAdd: (model: ModelChoice) => void;
  readonly onSort: (models: ReadonlyArray<ModelChoice>) => void;
  readonly onEffort: (model: ModelChoice, effort: Effort) => void;
  readonly onRemove: (model: ModelChoice) => void;
}) {
  const adding = useOpened();
  const picking = useOpened();
  const [pickingKey, setPickingKey] = useState<string | null>(null);
  const byKey = new Map(models.map((row) => [row.key, row.choice]));
  const picked = models.find((row) => row.key === pickingKey) ?? null;
  const pickEffort = (row: ModelRow) => {
    setPickingKey(row.key);
    picking.onOpenChange(true);
  };
  return (
    <ListSection
      title="Models"
      end={
        <Button
          variant="quiet"
          size="sm"
          disabled={options.length === 0}
          onClick={() => adding.onOpenChange(true)}
        >
          <PlusIcon aria-hidden />
          Add
        </Button>
      }
    >
      {models.length === 0 ? (
        <p className="text-caption text-pretty text-muted-foreground">
          No models yet. Turn on an agent, then add its models here.
        </p>
      ) : (
        <Sortable
          items={models}
          idOf={(row) => row.key}
          nameOf={(row) => row.title}
          label={`Models apps may use on ${name}, first tried first`}
          className={cn(INSET_LIST_CLASS, busy && 'opacity-90')}
          itemClassName={ITEM_CLASS}
          onMove={(keys) => onSort(keys.flatMap((key) => byKey.get(key) ?? []))}
        >
          {(row, moves) => (
            <div className="flex items-center gap-1 pr-1">
              {row.efforts.length > 1 ? (
                <button
                  type="button"
                  aria-label={`${row.title}, ${row.caption}. Change effort`}
                  className={cn(
                    rowClass({ lines: 2 }),
                    'min-w-0 flex-1 text-left',
                  )}
                  onClick={() => pickEffort(row)}
                >
                  <ListText>
                    <ListTitle>{row.title}</ListTitle>
                    <ListCaption>{row.caption}</ListCaption>
                  </ListText>
                </button>
              ) : (
                <div
                  className={cn(
                    rowClass({ lines: 2, press: false }),
                    'min-w-0 flex-1',
                  )}
                >
                  <ListText>
                    <ListTitle>{row.title}</ListTitle>
                    <ListCaption>{row.caption}</ListCaption>
                  </ListText>
                </div>
              )}
              <Menu>
                <MenuTrigger
                  render={<Button variant="ghost" size="icon" />}
                  aria-label={`More for ${row.title}`}
                >
                  <EllipsisIcon aria-hidden />
                </MenuTrigger>
                <MenuContent side="bottom" align="end" className="w-44">
                  {row.efforts.length > 1 && (
                    <MenuItem onClick={() => pickEffort(row)}>
                      Change effort
                    </MenuItem>
                  )}
                  <MenuItem
                    disabled={moves.up === null}
                    onClick={() => moves.up?.()}
                  >
                    Move up
                  </MenuItem>
                  <MenuItem
                    disabled={moves.down === null}
                    onClick={() => moves.down?.()}
                  >
                    Move down
                  </MenuItem>
                  <MenuItem destructive onClick={() => onRemove(row.choice)}>
                    Remove
                  </MenuItem>
                </MenuContent>
              </Menu>
              {moves.handle}
            </div>
          )}
        </Sortable>
      )}
      <Sheet
        opened={picking}
        title={picked === null ? 'Effort' : `Effort for ${picked.title}`}
        description="More effort thinks longer before it answers, and costs more."
      >
        <List
          className={INSET_LIST_CLASS}
          aria-label={
            picked === null ? 'Efforts' : `Efforts for ${picked.title}`
          }
        >
          {(picked?.efforts ?? []).map((option) => (
            <ListItem key={option.effort} className={INSET_ITEM_CLASS}>
              <DialogClose
                render={
                  <button
                    type="button"
                    aria-pressed={option.picked}
                    className={cn(rowClass(), 'w-full text-left')}
                  />
                }
                onClick={() => {
                  if (picked !== null && !option.picked)
                    onEffort(picked.choice, option.effort);
                }}
              >
                <ListText>
                  <ListTitle>{option.title}</ListTitle>
                </ListText>
                {option.picked && (
                  <CheckIcon aria-hidden className="size-4 shrink-0" />
                )}
              </DialogClose>
            </ListItem>
          ))}
        </List>
      </Sheet>
      <Sheet
        opened={adding}
        title="Add a model"
        description={`Apps on ${name} try the models in order, the first one first.`}
      >
        <List className={INSET_LIST_CLASS} aria-label="Models to add">
          {options.map((option) => (
            <ListItem key={option.key} className={INSET_ITEM_CLASS}>
              <DialogClose
                render={
                  <button
                    type="button"
                    className={cn(rowClass({ lines: 2 }), 'w-full text-left')}
                  />
                }
                onClick={() => onAdd(option.choice)}
              >
                <ListText>
                  <ListTitle>{option.title}</ListTitle>
                  <ListCaption>{option.provider}</ListCaption>
                </ListText>
                <PlusIcon
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </DialogClose>
            </ListItem>
          ))}
        </List>
      </Sheet>
    </ListSection>
  );
}
