import { ChevronRightIcon, EllipsisIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  ListCaption,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  type ComputerListShape,
  computerRowsOf,
  openedOf,
} from '../logic/shared/index.ts';
import { Failure, INSET_LIST_CLASS } from '../../../../../view/shared/index.ts';
import { StackPage } from '../../../view/shared/index.ts';
import { Sortable } from './shared/index.ts';

const COLUMN_CLASS =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] @3xl/page:px-8';

const ITEM_CLASS =
  "relative rounded-control bg-background before:pointer-events-none before:absolute before:top-0 before:right-2 before:left-(--gutter) before:border-t-(length:--hairline) before:border-border before:content-[''] first:before:hidden";

export function Body(
  self: ViewPropsOf<typeof ComputerListShape> & {
    readonly computer: ReactNode;
  },
) {
  const { send, model } = self;
  const rows = computerRowsOf(self);
  const opened = openedOf(self);
  return (
    <div className="relative h-full overflow-hidden">
      <div
        className="h-full overflow-y-auto overscroll-contain"
        inert={opened !== null}
      >
        <div className={cn(COLUMN_CLASS, 'flex flex-col gap-3')}>
          {model.failed !== null && (
            <Failure
              attempt="Couldn’t sort your Computers."
              reason={model.failed}
              onDismiss={() => send({ _tag: 'FailureDismissed' })}
            />
          )}
          {rows.length === 0 ? (
            <p className="text-body text-pretty text-muted-foreground">
              No Computers yet. Connect one from Computers.
            </p>
          ) : (
            <>
              <Sortable
                items={rows}
                idOf={(row) => row.id}
                nameOf={(row) => row.name}
                label="Your Computers, in order"
                className={INSET_LIST_CLASS}
                itemClassName={ITEM_CLASS}
                onMove={(computers) => send({ _tag: 'Reordered', computers })}
              >
                {(row, moves) => (
                  <div className="flex items-center gap-1 pr-1">
                    <button
                      type="button"
                      onClick={() =>
                        send({ _tag: 'ComputerOpened', computer: row.id })
                      }
                      className={cn(rowClass({ lines: 2 }), 'min-w-0 flex-1')}
                    >
                      <ListText>
                        <ListTitle>{row.name}</ListTitle>
                        <ListCaption>{row.caption}</ListCaption>
                      </ListText>
                      <ChevronRightIcon
                        aria-hidden
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    </button>
                    <Menu>
                      <MenuTrigger
                        render={<Button variant="ghost" size="icon" />}
                        aria-label={`More for ${row.name}`}
                      >
                        <EllipsisIcon aria-hidden />
                      </MenuTrigger>
                      <MenuContent side="bottom" align="end" className="w-44">
                        <MenuItem
                          onClick={() =>
                            send({ _tag: 'ComputerOpened', computer: row.id })
                          }
                        >
                          Open
                        </MenuItem>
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
                      </MenuContent>
                    </Menu>
                    {moves.handle}
                  </div>
                )}
              </Sortable>
              <p className="text-caption text-pretty text-muted-foreground">
                Drag a handle to change the order. Every device shows them in
                this order.
              </p>
            </>
          )}
        </div>
      </div>
      {opened !== null && (
        <StackPage
          key={opened.id}
          title={opened.name}
          back="Computers"
          onBack={() => send({ _tag: 'ComputerClosed' })}
        >
          {self.computer}
        </StackPage>
      )}
    </div>
  );
}
